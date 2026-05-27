import { emit, once, showUI } from '@create-figma-plugin/utilities'

import { buildDesignSystemSpec, buildScreenSpec, makeBudget } from './main/buildSpec'
import { registerCodegen } from './main/codegen'
import { getTopLevelPageRoots, getValidSelection, selectionSummary } from './main/collectSelection'
import type { Budget } from './main/limits'
import { notifyError, shouldIncludeErrorDebug } from './main/notify'
import { loadUiPrefs, mergeAndSaveUiPrefs } from './main/uiPrefsStorage'
import { ensureStableId } from './main/stableIds'

import { PLUGIN_DISPLAY_NAME } from './constants'
import { preparePayloadForTransport } from './shared/payloadSize'
import { UI_MAX_HEIGHT, UI_MIN_HEIGHT, UI_SIZE_IDLE, UI_SIZE_RESULTS, UI_WIDTH } from './shared/uiSize'
import type { ProgressStage } from './shared/designMd'
import type { MainToUiMessage } from './shared/messages'
import { parseUiMessage } from './shared/messages'
import { defaultUiPrefs } from './shared/uiPrefs'

function postToUi(msg: MainToUiMessage): void {
  figma.ui.postMessage(msg)
}

function postSelectionInfo(): void {
  const nodes = getValidSelection()
  emit('SELECTION_INFO', {
    validCount: nodes.length,
    summary: selectionSummary(nodes),
    fileName: figma.root.name,
    pageName: figma.currentPage.name,
    topLevelFallbackCount: getTopLevelPageRoots().length
  })
}

async function postStoragePrefs(): Promise<void> {
  try {
    const prefs = await loadUiPrefs()
    postToUi({ type: 'STORAGE_PREFS', ...prefs })
  } catch {
    postToUi({ type: 'STORAGE_PREFS', ...defaultUiPrefs() })
  }
}

function attachRelaunch(roots: readonly SceneNode[]): void {
  for (const n of roots) {
    try {
      n.setRelaunchData({ regenerate: 'Re-generate spec' })
    } catch {
      /* ignore */
    }
  }
}

let activeBudget: Budget | null = null
let activeRunId: number | null = null

function postSpecError(runId: number, message: string, e: unknown): void {
  const debug =
    shouldIncludeErrorDebug() && e instanceof Error ? e.stack : undefined
  postToUi({ type: 'SPEC_ERROR', runId, message, debug })
  notifyError(message)
}

async function runMain(): Promise<void> {
  registerCodegen()

  showUI({
    themeColors: true,
    width: UI_SIZE_IDLE.width,
    height: UI_SIZE_IDLE.height,
    title: PLUGIN_DISPLAY_NAME
  })

  let selectionSyncTimer: ReturnType<typeof setTimeout> | undefined
  const scheduleSelectionSync = (): void => {
    if (selectionSyncTimer !== undefined) clearTimeout(selectionSyncTimer)
    selectionSyncTimer = setTimeout(() => {
      selectionSyncTimer = undefined
      postSelectionInfo()
    }, 0)
  }

  figma.on('selectionchange', scheduleSelectionSync)
  figma.on('currentpagechange', scheduleSelectionSync)

  figma.ui.onmessage = async (raw) => {
    const msg = parseUiMessage(raw)
    if (!msg) return

    if (msg.type === 'UI_READY') {
      await postStoragePrefs()
      postSelectionInfo()
      return
    }

    if (msg.type === 'UI_LAYOUT') {
      const size = msg.phase === 'results' ? UI_SIZE_RESULTS : UI_SIZE_IDLE
      figma.ui.resize(size.width, size.height)
      return
    }

    if (msg.type === 'UI_RESIZE') {
      const width = Math.round(msg.width) || UI_WIDTH
      const height = Math.min(UI_MAX_HEIGHT, Math.max(UI_MIN_HEIGHT, Math.round(msg.height)))
      figma.ui.resize(width, height)
      return
    }

    if (msg.type === 'SAVE_STORAGE_PREFS') {
      try {
        const { type: _t, ...partial } = msg
        await mergeAndSaveUiPrefs(partial)
      } catch {
        /* ignore */
      }
      return
    }

    if (msg.type === 'CANCEL_REQUEST') {
      activeRunId = null
      if (activeBudget) activeBudget.cancel()
      return
    }

    if (msg.type === 'REQUEST_SPEC') {
      const runId = msg.runId
      activeRunId = runId
      try {
        const budget = makeBudget(msg.mode, (tick) => {
          if (activeRunId !== runId) return
          postToUi({
            type: 'SPEC_PROGRESS',
            runId,
            stage: tick.stage as ProgressStage,
            current: tick.current,
            total: tick.total,
            elapsedMs: tick.elapsedMs
          })
        })
        activeBudget = budget
        try {
          if (budget.shouldAbort()) {
            return
          }

          if (msg.mode === 'design-system') {
            const rawPayload = await buildDesignSystemSpec(budget, { dedupeColors: msg.dedupeColors })
            if (activeRunId !== runId || budget.isCancelled()) return
            const { payload } = preparePayloadForTransport(rawPayload)
            figma.ui.resize(UI_SIZE_RESULTS.width, UI_SIZE_RESULTS.height)
            postToUi({ type: 'SPEC_RESULT', runId, payload })
          } else {
            const selection = getValidSelection()
            const roots: SceneNode[] = selection.length > 0 ? selection : []
            if (roots.length === 0) {
              postToUi({
                type: 'SPEC_ERROR',
                runId,
                message: 'Select a frame, component, or section to capture its screen.'
              })
              return
            }
            const rawPayload = await buildScreenSpec(
              roots,
              {
                mode: 'screen',
                includeThumbnail: msg.includeThumbnail,
                dedupeColors: msg.dedupeColors,
                includeSectionSnapshots: msg.includeSectionSnapshots
              },
              budget
            )
            if (activeRunId !== runId || budget.isCancelled()) return
            attachRelaunch(roots)
            for (const n of roots) ensureStableId(n)
            const { payload } = preparePayloadForTransport(rawPayload)
            figma.ui.resize(UI_SIZE_RESULTS.width, UI_SIZE_RESULTS.height)
            postToUi({ type: 'SPEC_RESULT', runId, payload })
          }
        } finally {
          if (activeBudget === budget) activeBudget = null
        }
      } catch (e) {
        if (activeRunId !== runId) return
        const message = e instanceof Error ? e.message : String(e)
        postSpecError(runId, message, e)
      }
    }
  }

  once('CLOSE', () => {
    figma.closePlugin()
  })
}

export default async function (): Promise<void> {
  await runMain()
}
