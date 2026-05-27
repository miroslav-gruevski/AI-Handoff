import { describe, expect, it } from 'vitest'

import {
  deviceClassFromWidth,
  kebabFromVariableName,
  pxLabel,
  rgbToHex,
  round,
  utf8ByteLength
} from '../src/main/designMd/format'

describe('format helpers', () => {
  it('rgbToHex clamps and pads channels', () => {
    expect(rgbToHex(1, 1, 1)).toBe('#FFFFFF')
    expect(rgbToHex(0, 0, 0)).toBe('#000000')
    expect(rgbToHex(1, 0, 0, 0.5)).toBe('#FF000080')
    expect(rgbToHex(2, -1, 0)).toBe('#FF0000')
  })

  it('round respects digits', () => {
    expect(round(1.2345, 2)).toBe(1.23)
    expect(round(1.999, 0)).toBe(2)
    expect(round(Number.NaN)).toBe(0)
  })

  it('kebabFromVariableName flattens paths', () => {
    expect(kebabFromVariableName('color/text/primary')).toBe('color-text-primary')
    expect(kebabFromVariableName('  Heading XL ')).toBe('heading-xl')
    expect(kebabFromVariableName('')).toBe('token')
  })

  it('utf8ByteLength counts multibyte characters', () => {
    expect(utf8ByteLength('abc')).toBe(3)
    expect(utf8ByteLength('é')).toBe(2)
    expect(utf8ByteLength('漢')).toBe(3)
    expect(utf8ByteLength('🙂')).toBe(4)
  })

  it('pxLabel rounds and appends unit', () => {
    expect(pxLabel(8)).toBe('8px')
    expect(pxLabel(8.5)).toBe('8.5px')
  })

  it('deviceClassFromWidth buckets correctly', () => {
    expect(deviceClassFromWidth(390)).toBe('mobile')
    expect(deviceClassFromWidth(768)).toBe('tablet')
    expect(deviceClassFromWidth(1440)).toBe('desktop')
    expect(deviceClassFromWidth(0)).toBe('unknown')
  })
})
