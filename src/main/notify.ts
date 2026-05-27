import { PLUGIN_DISPLAY_NAME } from '../constants'

export function notifyError(message: string): void {
  try {
    figma.notify(`${PLUGIN_DISPLAY_NAME}: ${message}`, { error: true })
  } catch {
    /* ignore */
  }
}

export function shouldIncludeErrorDebug(): boolean {
  try {
    return figma.mode === 'inspect' || figma.mode === 'codegen'
  } catch {
    return false
  }
}
