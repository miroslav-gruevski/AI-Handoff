export const UI_WIDTH = 360 as const

/** Setup screen with header, scope, output, footer (options closed). */
export const UI_SIZE_IDLE = { width: UI_WIDTH, height: 580 } as const

/** Export / results step with markdown preview. */
export const UI_SIZE_RESULTS = { width: UI_WIDTH, height: 720 } as const

export const UI_MIN_HEIGHT = 520 as const
export const UI_MAX_HEIGHT = 900 as const

export type UiLayoutPhase = 'idle' | 'results'

export type SetupLayoutFlags = {
  showOutput: boolean
  optionsOpen: boolean
  hasError: boolean
  isScreenMode: boolean
}

/** Stable setup heights (no scrollHeight measure) to avoid resize creep on click. */
export function computeIdleHeight(flags: SetupLayoutFlags): number {
  let height = 532
  if (flags.showOutput) height += 76
  if (flags.hasError) height += 128
  if (flags.optionsOpen) {
    height += flags.isScreenMode ? 104 : 44
  }
  return Math.min(UI_MAX_HEIGHT, Math.max(UI_MIN_HEIGHT, height))
}
