import type { SpecMode } from './specPayload'

export type UiPrefsState = {
  mode: SpecMode
  includeThumbnail: boolean
  dedupeColors: boolean
  includeSectionSnapshots: boolean
}

export type UiPrefsPartial = Partial<UiPrefsState>

export function defaultUiPrefs(): UiPrefsState {
  return {
    mode: 'screen',
    includeThumbnail: true,
    dedupeColors: true,
    includeSectionSnapshots: true
  }
}

function isMode(v: unknown): v is SpecMode {
  return v === 'screen' || v === 'design-system'
}

/** Merge stored fields into defaults. Tolerates unknown keys for forward compat. */
export function mergeStoredUiPrefs(raw: unknown, base: UiPrefsState): UiPrefsState {
  const out = { ...base }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  const o = raw as Record<string, unknown>
  if (isMode(o.mode)) out.mode = o.mode
  if (typeof o.includeThumbnail === 'boolean') out.includeThumbnail = o.includeThumbnail
  if (typeof o.dedupeColors === 'boolean') out.dedupeColors = o.dedupeColors
  if (typeof o.includeSectionSnapshots === 'boolean') out.includeSectionSnapshots = o.includeSectionSnapshots
  return out
}
