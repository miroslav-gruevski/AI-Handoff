import { STORAGE_UI_PREFS } from '../constants'
import { defaultUiPrefs, mergeStoredUiPrefs, type UiPrefsPartial, type UiPrefsState } from '../shared/uiPrefs'

export async function loadUiPrefs(): Promise<UiPrefsState> {
  const base = defaultUiPrefs()
  const raw = await figma.clientStorage.getAsync(STORAGE_UI_PREFS)
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return mergeStoredUiPrefs(raw, base)
  }
  return base
}

export async function mergeAndSaveUiPrefs(partial: UiPrefsPartial): Promise<void> {
  const cur = await loadUiPrefs()
  const next: UiPrefsState = { ...cur, ...partial }
  await figma.clientStorage.setAsync(STORAGE_UI_PREFS, next)
}
