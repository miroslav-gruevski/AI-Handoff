import { describe, expect, it } from 'vitest'

import {
  colorObservationFromRgb,
  mergeColorObservationsByHex,
  nameColors,
  nameRounded,
  nameSpacing,
  nameTypography,
  type TypographyObservation
} from '../src/main/designMd/tokens'

describe('nameColors', () => {
  it('assigns bound variable name when available', () => {
    const obs = colorObservationFromRgb({ r: 0.2, g: 0.4, b: 0.7, a: 1 }, 'color/text/primary')
    const named = nameColors([obs])
    expect(named[0].name).toBe('color-text-primary')
    expect(named[0].value).toMatch(/^#/)
  })

  it('falls back to semantic names', () => {
    const a = colorObservationFromRgb({ r: 1, g: 1, b: 1, a: 1 }, null)
    const b = colorObservationFromRgb({ r: 0, g: 0, b: 0, a: 1 }, null)
    const c = colorObservationFromRgb({ r: 0.3, g: 0.4, b: 0.9, a: 1 }, null)
    const named = nameColors([a, b, c])
    const names = named.map((n) => n.name)
    expect(names).toContain('surface')
    expect(names).toContain('on-surface')
    expect(names.some((n) => /primary|color-/.test(n))).toBe(true)
  })

  it('preserves usage counts', () => {
    const obs = colorObservationFromRgb({ r: 0, g: 0, b: 1, a: 1 }, null)
    obs.uses = 5
    const named = nameColors([obs])
    expect(named[0].uses).toBe(5)
  })
})

describe('mergeColorObservationsByHex', () => {
  it('merges same hex and sums uses', () => {
    const a = colorObservationFromRgb({ r: 17 / 255, g: 17 / 255, b: 17 / 255, a: 1 }, null)
    a.uses = 2
    const b = colorObservationFromRgb({ r: 17 / 255, g: 17 / 255, b: 17 / 255, a: 1 }, 'color/text/muted')
    b.uses = 5
    const merged = mergeColorObservationsByHex([a, b])
    expect(merged).toHaveLength(1)
    expect(merged[0].value).toBe('#111111')
    expect(merged[0].uses).toBe(7)
    expect(merged[0].originalName).toBe('color/text/muted')
  })

  it('keeps distinct hex values separate', () => {
    const a = colorObservationFromRgb({ r: 1, g: 1, b: 1, a: 1 }, null)
    const b = colorObservationFromRgb({ r: 0, g: 0, b: 0, a: 1 }, null)
    expect(mergeColorObservationsByHex([a, b])).toHaveLength(2)
  })
})

describe('nameTypography', () => {
  it('orders by font size descending and labels by tier', () => {
    const t1: TypographyObservation = {
      fontFamily: 'Inter',
      fontStyle: 'Regular',
      fontWeight: 400,
      fontSize: 16,
      lineHeight: { unit: 'AUTO', value: null },
      letterSpacing: null,
      textCase: null,
      textDecoration: null,
      originalName: null,
      uses: 3
    }
    const t2: TypographyObservation = { ...t1, fontSize: 48, uses: 1 }
    const t3: TypographyObservation = { ...t1, fontSize: 12, uses: 2 }
    const named = nameTypography([t1, t2, t3])
    expect(named[0].fontSize).toBe(48)
    expect(named[0].name).toBe('display-lg')
    expect(named[1].name).toBe('body-lg')
    expect(named[2].name).toBe('body-sm')
  })
})

describe('nameSpacing + nameRounded', () => {
  it('produces the spacing scale in ascending order', () => {
    const named = nameSpacing([
      { value: 16, originalName: null, uses: 5 },
      { value: 4, originalName: null, uses: 2 },
      { value: 24, originalName: null, uses: 1 }
    ])
    expect(named.map((n) => n.value)).toEqual([4, 16, 24])
    expect(named.map((n) => n.name)).toEqual(['none', 'xs', 'sm'])
  })

  it('handles rounded with full pill', () => {
    const named = nameRounded([
      { value: 8, originalName: null, uses: 5 },
      { value: 9999, originalName: null, uses: 1 }
    ])
    const fullToken = named.find((n) => n.value === 9999)
    expect(fullToken?.name).toBe('full')
  })
})
