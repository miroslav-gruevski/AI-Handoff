import { describe, expect, it } from 'vitest'

import { defaultUiPrefs, mergeStoredUiPrefs } from '../src/shared/uiPrefs'

describe('uiPrefs', () => {
  it('defaults to screen mode with thumbnail on', () => {
    expect(defaultUiPrefs()).toEqual({
      mode: 'screen',
      includeThumbnail: true,
      dedupeColors: true,
      includeSectionSnapshots: true
    })
  })

  it('merges stored fields and ignores junk', () => {
    const merged = mergeStoredUiPrefs(
      { mode: 'design-system', includeThumbnail: false, dedupeColors: false, unknown: 1 },
      defaultUiPrefs()
    )
    expect(merged).toEqual({
      mode: 'design-system',
      includeThumbnail: false,
      dedupeColors: false,
      includeSectionSnapshots: true
    })
  })

  it('keeps defaults on invalid input', () => {
    expect(mergeStoredUiPrefs(null, defaultUiPrefs())).toEqual(defaultUiPrefs())
    expect(mergeStoredUiPrefs('bogus', defaultUiPrefs())).toEqual(defaultUiPrefs())
  })
})
