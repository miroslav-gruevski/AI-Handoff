import { emit } from '@create-figma-plugin/utilities'

import type { SetupLayoutFlags } from '../shared/uiSize'
import { UI_SIZE_IDLE, UI_WIDTH, computeIdleHeight } from '../shared/uiSize'

export type SyncPhase = 'idle' | 'running' | 'done' | 'error'

export function syncPluginSize(phase: SyncPhase, setup?: SetupLayoutFlags): void {
  if (phase === 'done') {
    emit('UI_LAYOUT', { phase: 'results' })
    return
  }

  if (phase === 'running') {
    emit('UI_RESIZE', { width: UI_WIDTH, height: UI_SIZE_IDLE.height - 96 })
    return
  }

  const height = computeIdleHeight({
    showOutput: setup?.showOutput ?? false,
    optionsOpen: setup?.optionsOpen ?? false,
    hasError: setup?.hasError ?? false,
    isScreenMode: setup?.isScreenMode ?? true
  })

  emit('UI_RESIZE', { width: UI_WIDTH, height })
}
