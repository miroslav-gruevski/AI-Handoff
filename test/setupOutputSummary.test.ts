import { describe, expect, it } from 'vitest'

import { scopeHelpLine, setupOutputSummary } from '../src/ui/setupOutputSummary'

describe('setupOutputSummary', () => {
  it('scope help mentions the visual pack when section exports are on', () => {
    expect(scopeHelpLine('screen', true, true)).toContain('visual pack')
    expect(scopeHelpLine('screen', false, true)).toContain('visual pack')
  })

  it('scope help stays tokens-only when visuals are off', () => {
    expect(scopeHelpLine('screen', false, false)).not.toContain('visual pack')
    expect(scopeHelpLine('screen', false, false)).toContain('SCREEN.md')
  })

  it('document mode scope help has no pack', () => {
    expect(scopeHelpLine('design-system', true, true)).toBe(
      'DESIGN.md from every page in the file.'
    )
  })

  it('output summary matches visual options', () => {
    expect(setupOutputSummary('screen', true, true).detail).toContain('ZIP')
  })
})
