import { describe, expect, it } from 'vitest'

import { detectPattern } from '../src/main/designMd/intent'

function makeHints(overrides: Parameters<typeof detectPattern>[0] extends infer T ? Partial<T> : never): Parameters<typeof detectPattern>[0] {
  return {
    name: 'Frame',
    type: 'FRAME',
    width: 600,
    height: 400,
    layoutMode: 'NONE',
    childCount: 0,
    childTypes: [],
    childInstanceNames: [],
    hasShadow: false,
    hasFill: false,
    hasRadius: false,
    hasStroke: false,
    parentLayout: 'NONE',
    hasText: false,
    inputLikeChildren: 0,
    ...overrides
  } as Parameters<typeof detectPattern>[0]
}

describe('intent detection', () => {
  it('matches header by name', () => {
    expect(detectPattern(makeHints({ name: 'Header' }))).toBe('header')
    expect(detectPattern(makeHints({ name: 'topbar/main' }))).toBe('header')
  })

  it('matches modal heuristic', () => {
    expect(
      detectPattern(
        makeHints({ name: 'Confirmation', hasShadow: true, hasRadius: true, width: 480, height: 320 })
      )
    ).toBe('modal')
  })

  it('matches button heuristic', () => {
    expect(
      detectPattern(
        makeHints({ name: 'PrimaryCTA', layoutMode: 'HORIZONTAL', hasFill: true, hasText: true, height: 48, width: 160 })
      )
    ).toBe('button')
  })

  it('matches card heuristic', () => {
    expect(
      detectPattern(makeHints({ name: 'PricingPlan', hasRadius: true, hasFill: true, width: 320, height: 240 }))
    ).toBe('card')
  })

  it('falls back to section for unrecognised frames', () => {
    expect(detectPattern(makeHints({ name: 'Misc' }))).toBe('section')
  })

  it('recognises a vertical list of repeated children', () => {
    expect(
      detectPattern(
        makeHints({
          name: 'Stack',
          layoutMode: 'VERTICAL',
          childCount: 4,
          childTypes: ['INSTANCE', 'INSTANCE', 'INSTANCE', 'INSTANCE']
        })
      )
    ).toBe('list')
  })
})
