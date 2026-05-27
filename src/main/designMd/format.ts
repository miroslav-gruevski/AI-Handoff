/**
 * Pure formatting utilities used by the collector and serializers. No Figma globals.
 */

import type { RGB } from '../../shared/designMd'

export function clamp01(n: number): number {
  if (Number.isNaN(n)) return 0
  if (n < 0) return 0
  if (n > 1) return 1
  return n
}

export function to255(n: number): number {
  return Math.round(clamp01(n) * 255)
}

export function rgbToHex(r: number, g: number, b: number, a = 1): string {
  const hh = (n: number) => to255(n).toString(16).padStart(2, '0')
  const base = `#${hh(r)}${hh(g)}${hh(b)}`.toUpperCase()
  if (a >= 1) return base
  return `${base}${hh(a).toUpperCase()}`
}

/** Canonical hex key for deduping (#RRGGBB, opaque alpha stripped). */
export function normalizeHex(hex: string): string {
  const h = hex.trim().toUpperCase()
  if (/^#[0-9A-F]{8}$/.test(h) && h.endsWith('FF')) return h.slice(0, 7)
  return h
}

export function rgbaCss(c: RGB): string {
  return `rgba(${to255(c.r)}, ${to255(c.g)}, ${to255(c.b)}, ${round(c.a, 3)})`
}

export function round(value: number, digits = 2): number {
  if (!Number.isFinite(value)) return 0
  const f = Math.pow(10, digits)
  return Math.round(value * f) / f
}

/** Normalise a variable path like `color/text/primary` to a flat token key. */
export function kebabFromVariableName(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) return 'token'
  return trimmed
    .replace(/[\\/]+/g, '-')
    .replace(/[^A-Za-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()
}

export { utf8ByteLength } from '../../shared/utf8'

export function pxLabel(value: number): string {
  return `${round(value)}px`
}

export function indent(depth: number, str = '  '): string {
  return str.repeat(Math.max(0, depth))
}

/** Pluralise: `1 item`, `2 items`. */
export function plural(n: number, singular: string, plural?: string): string {
  if (n === 1) return `1 ${singular}`
  return `${n} ${plural ?? `${singular}s`}`
}

export function deviceClassFromWidth(width: number): 'mobile' | 'tablet' | 'desktop' | 'unknown' {
  if (!Number.isFinite(width) || width <= 0) return 'unknown'
  if (width < 480) return 'mobile'
  if (width < 960) return 'tablet'
  return 'desktop'
}
