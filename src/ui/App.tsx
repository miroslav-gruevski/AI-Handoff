/** @jsx h */
import { Button, IconArrowLeft16, IconSwap16 } from '@create-figma-plugin/ui'
import { emit, on } from '@create-figma-plugin/utilities'
import { h, type JSX } from 'preact'
import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef } from 'preact/hooks'

import type { ProgressStage } from '../shared/designMd'
import type { SpecMode, SpecPayload } from '../shared/specPayload'
import { createRunId } from '../shared/runId'
import { parseMainMessage } from '../shared/messages'

import { downloadVisualPack } from './assetPack'
import { FileContextIcon } from './components/FileContextIcon'
import { IconLabel } from './components/IconLabel'
import { ResultsScreen } from './components/ResultsScreen'
import { RunningPanel } from './components/RunningPanel'
import { SetupScreen } from './components/SetupScreen'
import { StepIndicator, type WizardStep } from './components/StepIndicator'
import { copy } from './copy'
import type { SetupLayoutFlags } from '../shared/uiSize'
import { syncPluginSize } from './syncPluginSize'

type Phase = 'idle' | 'running' | 'done' | 'error'

type State = {
  mode: SpecMode
  includeThumbnail: boolean
  dedupeColors: boolean
  includeSectionSnapshots: boolean
  phase: Phase
  selectionCount: number
  selectionSummary: string
  fileName: string
  pageName: string
  payload: SpecPayload | null
  error: string | null
  errorDetails: string | null
  progress: { stage: ProgressStage; current: number; total: number; elapsedMs: number } | null
  runStartedAt: number
  toast: string | null
  warningsOpen: boolean
  previewCollapsed: boolean
  activeRunId: number
}

const initialState: State = {
  mode: 'screen',
  includeThumbnail: true,
  dedupeColors: true,
  includeSectionSnapshots: true,
  phase: 'idle',
  selectionCount: 0,
  selectionSummary: '',
  fileName: '',
  pageName: '',
  payload: null,
  error: null,
  errorDetails: null,
  progress: null,
  runStartedAt: 0,
  toast: null,
  warningsOpen: false,
  previewCollapsed: false,
  activeRunId: 0
}

type Action =
  | { type: 'set_mode'; mode: SpecMode }
  | { type: 'set_thumbnail'; value: boolean }
  | { type: 'set_dedupe_colors'; value: boolean }
  | { type: 'set_section_snapshots'; value: boolean }
  | { type: 'set_selection'; count: number; summary: string; fileName: string; pageName: string }
  | {
      type: 'set_prefs'
      mode: SpecMode
      includeThumbnail: boolean
      dedupeColors: boolean
      includeSectionSnapshots: boolean
    }
  | { type: 'request_start'; runId: number }
  | { type: 'request_progress'; stage: ProgressStage; current: number; total: number; elapsedMs: number }
  | { type: 'request_done'; payload: SpecPayload }
  | { type: 'request_error'; message: string; details: string | null }
  | { type: 'reset_to_idle' }
  | { type: 'toast'; message: string | null }
  | { type: 'toggle_warnings' }
  | { type: 'toggle_preview' }

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'set_mode':
      return { ...state, mode: action.mode }
    case 'set_thumbnail':
      return { ...state, includeThumbnail: action.value }
    case 'set_dedupe_colors':
      return { ...state, dedupeColors: action.value }
    case 'set_section_snapshots':
      return { ...state, includeSectionSnapshots: action.value }
    case 'set_selection':
      return {
        ...state,
        selectionCount: action.count,
        selectionSummary: action.summary,
        fileName: action.fileName,
        pageName: action.pageName
      }
    case 'set_prefs':
      return {
        ...state,
        mode: action.mode,
        includeThumbnail: action.includeThumbnail,
        dedupeColors: action.dedupeColors,
        includeSectionSnapshots: action.includeSectionSnapshots
      }
    case 'request_start':
      return {
        ...state,
        phase: 'running',
        activeRunId: action.runId,
        error: null,
        errorDetails: null,
        progress: null,
        runStartedAt: Date.now(),
        previewCollapsed: false
      }
    case 'request_progress':
      return {
        ...state,
        progress: {
          stage: action.stage,
          current: action.current,
          total: action.total,
          elapsedMs: action.elapsedMs
        }
      }
    case 'request_done':
      return {
        ...state,
        phase: 'done',
        payload: action.payload,
        progress: null,
        runStartedAt: 0,
        previewCollapsed: false
      }
    case 'request_error':
      return {
        ...state,
        phase: 'error',
        error: action.message,
        errorDetails: action.details,
        progress: null,
        runStartedAt: 0
      }
    case 'reset_to_idle':
      return {
        ...state,
        phase: 'idle',
        error: null,
        errorDetails: null,
        payload: null,
        progress: null,
        runStartedAt: 0,
        warningsOpen: false,
        previewCollapsed: false,
        activeRunId: 0
      }
    case 'toast':
      return { ...state, toast: action.message }
    case 'toggle_warnings':
      return { ...state, warningsOpen: !state.warningsOpen }
    case 'toggle_preview':
      return { ...state, previewCollapsed: !state.previewCollapsed }
    default:
      return state
  }
}

function fileContextLabel(fileName: string, pageName: string): string {
  if (!fileName) return copy.header.noFile
  return pageName ? `${fileName} · ${pageName}` : fileName
}

function wizardStep(phase: Phase): WizardStep {
  if (phase === 'running' || phase === 'error') return 'generating'
  if (phase === 'done') return 'export'
  return 'setup'
}

export function App(): JSX.Element {
  const [state, dispatch] = useReducer(reducer, initialState)
  const hydratedRef = useRef(false)
  const runIdRef = useRef(0)

  useEffect(() => {
    const stopSelectionSync = on(
      'SELECTION_INFO',
      (info: {
        validCount: number
        summary: string
        fileName: string
        pageName: string
      }) => {
        dispatch({
          type: 'set_selection',
          count: info.validCount,
          summary: info.summary,
          fileName: info.fileName,
          pageName: info.pageName
        })
      }
    )
    emit('UI_READY')
    return stopSelectionSync
  }, [])

  useEffect(() => {
    if (!hydratedRef.current) return
    emit('SAVE_STORAGE_PREFS', {
      mode: state.mode,
      includeThumbnail: state.includeThumbnail,
      dedupeColors: state.dedupeColors,
      includeSectionSnapshots: state.includeSectionSnapshots
    })
  }, [state.mode, state.includeThumbnail, state.dedupeColors, state.includeSectionSnapshots])

  const requestLayoutSync = useCallback(
    (setup?: SetupLayoutFlags) => {
      syncPluginSize(state.phase, setup)
    },
    [state.phase]
  )

  useLayoutEffect(() => {
    requestLayoutSync()
  }, [requestLayoutSync, state.phase])

  useEffect(() => {
    function onMessage(event: MessageEvent): void {
      const msg = parseMainMessage(event.data)
      if (!msg) return

      if (msg.type === 'STORAGE_PREFS') {
        if (!hydratedRef.current) {
          hydratedRef.current = true
          dispatch({
            type: 'set_prefs',
            mode: msg.mode,
            includeThumbnail: msg.includeThumbnail,
            dedupeColors: msg.dedupeColors,
            includeSectionSnapshots: msg.includeSectionSnapshots
          })
        }
        return
      }

      if (msg.type === 'SELECTION_INFO') return

      if (msg.runId !== runIdRef.current) return

      if (msg.type === 'SPEC_PROGRESS') {
        dispatch({
          type: 'request_progress',
          stage: msg.stage,
          current: msg.current,
          total: msg.total,
          elapsedMs: msg.elapsedMs
        })
        return
      }

      if (msg.type === 'SPEC_RESULT') {
        dispatch({ type: 'request_done', payload: msg.payload })
        return
      }

      if (msg.type === 'SPEC_ERROR') {
        dispatch({
          type: 'request_error',
          message: msg.message,
          details: msg.debug ?? null
        })
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const isScreenMode = state.mode === 'screen'
  const canStart = isScreenMode ? state.selectionCount > 0 : true
  const isRunning = state.phase === 'running'
  const isExport = state.phase === 'done' && state.payload !== null
  const isError = state.phase === 'error'
  const isSetup = !isRunning && !isExport && !isError
  const showSetupPanel = isSetup || isError
  const step = wizardStep(state.phase)

  const requestSpec = useCallback(
    (runId: number) => {
      runIdRef.current = runId
      emit('REQUEST_SPEC', {
        runId,
        mode: state.mode,
        includeThumbnail: state.includeThumbnail,
        dedupeColors: state.dedupeColors,
        includeSectionSnapshots: state.includeSectionSnapshots
      })
    },
    [state.dedupeColors, state.includeSectionSnapshots, state.includeThumbnail, state.mode]
  )

  const onGenerate = useCallback(() => {
    if (!canStart) return
    const runId = createRunId()
    dispatch({ type: 'request_start', runId })
    requestSpec(runId)
  }, [canStart, requestSpec])

  const onCancel = useCallback(() => {
    runIdRef.current = 0
    emit('CANCEL_REQUEST')
    dispatch({ type: 'reset_to_idle' })
    dispatch({ type: 'toast', message: copy.toast.cancelled })
    window.setTimeout(() => dispatch({ type: 'toast', message: null }), 1800)
  }, [])

  const onCopy = useCallback(async () => {
    if (!state.payload) return
    try {
      await navigator.clipboard.writeText(state.payload.markdown)
      dispatch({ type: 'toast', message: copy.toast.copied })
    } catch {
      const ta = document.createElement('textarea')
      ta.value = state.payload.markdown
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
      dispatch({ type: 'toast', message: copy.toast.copied })
    }
    window.setTimeout(() => dispatch({ type: 'toast', message: null }), 1800)
  }, [state.payload])

  const onStartOver = useCallback(() => {
    dispatch({ type: 'reset_to_idle' })
  }, [])

  const onRegenerate = useCallback(() => {
    const runId = createRunId()
    dispatch({ type: 'request_start', runId })
    requestSpec(runId)
  }, [requestSpec])

  const onDownloadPack = useCallback(() => {
    if (!state.payload || state.payload.images.length === 0) return
    downloadVisualPack(state.payload.markdown, state.payload.suggestedFilename, state.payload.images)
    dispatch({ type: 'toast', message: copy.toast.packDownloaded })
    window.setTimeout(() => dispatch({ type: 'toast', message: null }), 1800)
  }, [state.payload])

  const onRetry = useCallback(() => {
    if (!canStart) {
      dispatch({ type: 'reset_to_idle' })
      return
    }
    const runId = createRunId()
    dispatch({ type: 'request_start', runId })
    requestSpec(runId)
  }, [canStart, requestSpec])

  const primaryLabel = useMemo(() => {
    if (isRunning) return copy.primary.documentRunning
    if (isError) return copy.primary.tryAgain
    if (!isScreenMode) return copy.primary.documentIdle
    if (state.selectionCount === 0) return copy.primary.screenEmpty
    return copy.primary.screenIdle
  }, [isError, isRunning, isScreenMode, state.selectionCount])

  const contextLabel = fileContextLabel(state.fileName, state.pageName)
  const runningStage = state.progress?.stage ?? 'walking-nodes'

  return (
    <div class={`app${isRunning ? ' app--running' : ''}${isExport ? ' app--export' : ''}`}>
      <header class="app-header">
        <div class="app-header__stepper">
          <StepIndicator active={step} />
        </div>
        <div class="app-header__context-row">
          <FileContextIcon />
          <span class="app-header__context truncate-1" title={contextLabel}>
            {contextLabel}
          </span>
        </div>
      </header>

      {isRunning ? (
        <RunningPanel
          stage={runningStage}
          current={state.progress?.current ?? 0}
          total={state.progress?.total ?? 0}
          elapsedMs={state.progress?.elapsedMs ?? 0}
          startedAt={state.runStartedAt}
          mode={state.mode}
          includeThumbnail={state.includeThumbnail}
          includeSectionSnapshots={state.includeSectionSnapshots}
        />
      ) : null}

      {showSetupPanel ? (
        <SetupScreen
          mode={state.mode}
          includeThumbnail={state.includeThumbnail}
          includeSectionSnapshots={state.includeSectionSnapshots}
          dedupeColors={state.dedupeColors}
          selectionCount={state.selectionCount}
          selectionSummary={state.selectionSummary}
          isRunning={false}
          error={state.phase === 'error' ? state.error : null}
          errorDetails={state.phase === 'error' ? state.errorDetails : null}
          onModeChange={(mode) => dispatch({ type: 'set_mode', mode })}
          onThumbnailChange={(value) => dispatch({ type: 'set_thumbnail', value })}
          onSectionsChange={(value) => dispatch({ type: 'set_section_snapshots', value })}
          onDedupeChange={(value) => dispatch({ type: 'set_dedupe_colors', value })}
          onRetry={onRetry}
          onStartOver={onStartOver}
          onLayoutChange={(layout) => requestLayoutSync(layout)}
        />
      ) : null}

      {isExport && state.payload ? (
        <ResultsScreen
          payload={state.payload}
          previewCollapsed={state.previewCollapsed}
          warningsOpen={state.warningsOpen}
          onCopy={onCopy}
          onDownloadPack={onDownloadPack}
          onTogglePreview={() => dispatch({ type: 'toggle_preview' })}
          onToggleWarnings={() => dispatch({ type: 'toggle_warnings' })}
        />
      ) : null}

      <footer class="app-footer">
        {isExport ? (
          <div class="footer-done">
            <button type="button" class="text-link" onClick={onRegenerate}>
              <IconLabel icon={<IconSwap16 />}>{copy.done.regenerate}</IconLabel>
            </button>
            <button type="button" class="text-link text-link--muted" onClick={onStartOver}>
              <IconLabel icon={<IconArrowLeft16 />} muted>
                {copy.done.startOver}
              </IconLabel>
            </button>
          </div>
        ) : (
          <Button
            fullWidth
            disabled={!isRunning && !isError && !canStart}
            secondary={isRunning}
            onClick={isRunning ? onCancel : isError ? onRetry : onGenerate}
          >
            {primaryLabel}
          </Button>
        )}
      </footer>

      <div class="sr-only" aria-live="polite" aria-atomic="true">
        {state.selectionSummary && state.phase === 'idle'
          ? copy.selectionLive.updated(state.selectionSummary)
          : ''}
      </div>

      {state.toast ? (
        <div class="toast" role="status" aria-live="polite">
          {state.toast}
        </div>
      ) : null}
    </div>
  )
}
