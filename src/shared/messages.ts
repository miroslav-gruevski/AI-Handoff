import type { ProgressStage } from './designMd'
import { unwrapPluginMessage } from './messageParse'
import type { SpecMode, SpecPayload } from './specPayload'
import type { UiLayoutPhase } from './uiSize'
import type { UiPrefsPartial, UiPrefsState } from './uiPrefs'

export type { ProgressStage } from './designMd'
export type { SpecPayload } from './specPayload'

const PROGRESS_STAGES: readonly ProgressStage[] = [
  'reading-tokens',
  'walking-nodes',
  'resolving-components',
  'rendering-thumbnail',
  'exporting-sections',
  'building-markdown',
  'almost-done'
]

export function isProgressStage(v: unknown): v is ProgressStage {
  return typeof v === 'string' && (PROGRESS_STAGES as readonly string[]).includes(v)
}

export type SelectionInfo = {
  type: 'SELECTION_INFO'
  validCount: number
  summary: string
  fileName: string
  pageName: string
  topLevelFallbackCount: number
}

export type SpecResultMessage = { type: 'SPEC_RESULT'; runId: number; payload: SpecPayload }
export type SpecErrorMessage = { type: 'SPEC_ERROR'; runId: number; message: string; debug?: string }
export type SpecProgressMessage = {
  type: 'SPEC_PROGRESS'
  runId: number
  stage: ProgressStage
  current: number
  total: number
  elapsedMs: number
}
export type StoragePrefsMessage = { type: 'STORAGE_PREFS' } & UiPrefsState

export type MainToUiMessage =
  | SelectionInfo
  | SpecResultMessage
  | SpecErrorMessage
  | SpecProgressMessage
  | StoragePrefsMessage

export type RequestSpecMessage = {
  type: 'REQUEST_SPEC'
  runId: number
  mode: SpecMode
  includeThumbnail: boolean
  dedupeColors: boolean
  includeSectionSnapshots: boolean
}

export type SaveStoragePrefsMessage = { type: 'SAVE_STORAGE_PREFS' } & UiPrefsPartial

export type UiToMainMessage =
  | { type: 'UI_READY' }
  | { type: 'UI_LAYOUT'; phase: UiLayoutPhase }
  | { type: 'UI_RESIZE'; width: number; height: number }
  | SaveStoragePrefsMessage
  | { type: 'CANCEL_REQUEST' }
  | RequestSpecMessage

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null
}

function readBool(m: Record<string, unknown>, key: string, defaultVal: boolean): boolean {
  const v = m[key]
  return typeof v === 'boolean' ? v : defaultVal
}

function coerceMode(v: unknown): SpecMode {
  return v === 'design-system' ? 'design-system' : 'screen'
}

function parseInner(m: Record<string, unknown>): UiToMainMessage | null {
  if (typeof m.type !== 'string') return null
  if (m.type === 'UI_READY') return { type: 'UI_READY' }
  if (m.type === 'UI_LAYOUT') {
    return m.phase === 'results' ? { type: 'UI_LAYOUT', phase: 'results' } : { type: 'UI_LAYOUT', phase: 'idle' }
  }
  if (m.type === 'UI_RESIZE') {
    const width = typeof m.width === 'number' ? m.width : 360
    const height = typeof m.height === 'number' ? m.height : 620
    return { type: 'UI_RESIZE', width, height }
  }
  if (m.type === 'CANCEL_REQUEST') return { type: 'CANCEL_REQUEST' }
  if (m.type === 'SAVE_STORAGE_PREFS') {
    const partial: UiPrefsPartial = {}
    if (m.mode === 'screen' || m.mode === 'design-system') partial.mode = m.mode
    if (typeof m.includeThumbnail === 'boolean') partial.includeThumbnail = m.includeThumbnail
    if (typeof m.dedupeColors === 'boolean') partial.dedupeColors = m.dedupeColors
    if (typeof m.includeSectionSnapshots === 'boolean') {
      partial.includeSectionSnapshots = m.includeSectionSnapshots
    }
    if (Object.keys(partial).length === 0) return null
    return { type: 'SAVE_STORAGE_PREFS', ...partial }
  }
  if (m.type === 'REQUEST_SPEC') {
    const runId = typeof m.runId === 'number' && Number.isFinite(m.runId) ? m.runId : 0
    return {
      type: 'REQUEST_SPEC',
      runId,
      mode: coerceMode(m.mode),
      includeThumbnail: readBool(m, 'includeThumbnail', true),
      dedupeColors: readBool(m, 'dedupeColors', true),
      includeSectionSnapshots: readBool(m, 'includeSectionSnapshots', true)
    }
  }
  return null
}

/** Messages from UI `emit()` use `[eventName, payload?]` (create-figma-plugin utilities). */
function parseEmitTuple(raw: unknown): UiToMainMessage | null {
  if (!Array.isArray(raw) || raw.length < 1 || typeof raw[0] !== 'string') return null
  const name = raw[0]
  const payload = raw.length > 1 ? raw[1] : undefined
  if (name === 'UI_READY') return { type: 'UI_READY' }
  if (name === 'UI_LAYOUT') {
    const m = isRecord(payload) ? payload : {}
    return m.phase === 'results' ? { type: 'UI_LAYOUT', phase: 'results' } : { type: 'UI_LAYOUT', phase: 'idle' }
  }
  if (name === 'UI_RESIZE') {
    const m = isRecord(payload) ? payload : {}
    const width = typeof m.width === 'number' ? m.width : 360
    const height = typeof m.height === 'number' ? m.height : 620
    return { type: 'UI_RESIZE', width, height }
  }
  if (name === 'CANCEL_REQUEST') return { type: 'CANCEL_REQUEST' }
  if (name === 'SAVE_STORAGE_PREFS') {
    if (!isRecord(payload)) return null
    const partial: UiPrefsPartial = {}
    if (payload.mode === 'screen' || payload.mode === 'design-system') partial.mode = payload.mode
    if (typeof payload.includeThumbnail === 'boolean') partial.includeThumbnail = payload.includeThumbnail
    if (typeof payload.dedupeColors === 'boolean') partial.dedupeColors = payload.dedupeColors
    if (typeof payload.includeSectionSnapshots === 'boolean') {
      partial.includeSectionSnapshots = payload.includeSectionSnapshots
    }
    if (Object.keys(partial).length === 0) return null
    return { type: 'SAVE_STORAGE_PREFS', ...partial }
  }
  if (name === 'REQUEST_SPEC') {
    const m = isRecord(payload) ? payload : {}
    const runId = typeof m.runId === 'number' && Number.isFinite(m.runId) ? m.runId : 0
    return {
      type: 'REQUEST_SPEC',
      runId,
      mode: coerceMode(m.mode),
      includeThumbnail: readBool(m, 'includeThumbnail', true),
      dedupeColors: readBool(m, 'dedupeColors', true),
      includeSectionSnapshots: readBool(m, 'includeSectionSnapshots', true)
    }
  }
  return null
}

function parseSpecPayload(v: unknown): SpecPayload | null {
  if (!isRecord(v)) return null
  if (typeof v.markdown !== 'string' || typeof v.suggestedFilename !== 'string') return null
  if (!Array.isArray(v.images) || !isRecord(v.meta)) return null
  return v as SpecPayload
}

export function parseMainMessage(raw: unknown): MainToUiMessage | null {
  const inner = unwrapPluginMessage(raw)
  if (!isRecord(inner) || typeof inner.type !== 'string') return null

  if (inner.type === 'SELECTION_INFO') {
    return {
      type: 'SELECTION_INFO',
      validCount: typeof inner.validCount === 'number' ? inner.validCount : 0,
      summary: typeof inner.summary === 'string' ? inner.summary : '',
      fileName: typeof inner.fileName === 'string' ? inner.fileName : '',
      pageName: typeof inner.pageName === 'string' ? inner.pageName : '',
      topLevelFallbackCount:
        typeof inner.topLevelFallbackCount === 'number' ? inner.topLevelFallbackCount : 0
    }
  }

  if (inner.type === 'STORAGE_PREFS') {
    return {
      type: 'STORAGE_PREFS',
      mode: inner.mode === 'design-system' ? 'design-system' : 'screen',
      includeThumbnail: readBool(inner, 'includeThumbnail', true),
      dedupeColors: readBool(inner, 'dedupeColors', true),
      includeSectionSnapshots: readBool(inner, 'includeSectionSnapshots', true)
    }
  }

  const runId = typeof inner.runId === 'number' && Number.isFinite(inner.runId) ? inner.runId : 0

  if (inner.type === 'SPEC_PROGRESS') {
    return {
      type: 'SPEC_PROGRESS',
      runId,
      stage: isProgressStage(inner.stage) ? inner.stage : 'building-markdown',
      current: typeof inner.current === 'number' ? inner.current : 0,
      total: typeof inner.total === 'number' ? inner.total : 0,
      elapsedMs: typeof inner.elapsedMs === 'number' ? inner.elapsedMs : 0
    }
  }

  if (inner.type === 'SPEC_RESULT') {
    const payload = parseSpecPayload(inner.payload)
    if (!payload) return null
    return { type: 'SPEC_RESULT', runId, payload }
  }

  if (inner.type === 'SPEC_ERROR') {
    return {
      type: 'SPEC_ERROR',
      runId,
      message: typeof inner.message === 'string' ? inner.message : 'Something went wrong.',
      debug: typeof inner.debug === 'string' ? inner.debug : undefined
    }
  }

  return null
}

export function parseUiMessage(raw: unknown): UiToMainMessage | null {
  const fromEmit = parseEmitTuple(raw)
  if (fromEmit) return fromEmit
  if (!isRecord(raw)) return null
  if (typeof raw.type === 'string') return parseInner(raw)
  if (raw.pluginMessage !== undefined) {
    const inner = raw.pluginMessage
    const fromWrappedEmit = parseEmitTuple(inner)
    if (fromWrappedEmit) return fromWrappedEmit
    if (isRecord(inner)) return parseInner(inner)
  }
  return null
}
