/**
 * Token naming + deduplication. Used by the collector to assign stable, human-friendly
 * names to the colors, typography, spacing, and radius values observed during the walk.
 *
 * Rules:
 *   1. If the source had a bound variable, prefer its normalised name.
 *   2. Otherwise, assign deterministic semantic names based on role + frequency,
 *      ensuring re-runs over the same selection produce the same token names.
 */

import type { ColorToken, RGB, SpacingToken, TokenName, TypographyToken } from '../../shared/designMd'

import { kebabFromVariableName, normalizeHex, rgbToHex, round } from './format'

export type ColorObservation = {
  value: string
  originalName: string | null
  uses: number
  /** Luminance for role-based semantic assignment. */
  luminance: number
  chroma: number
  hue: number
}

function lumOfHex(hex: string): number {
  const m = hex.replace('#', '')
  if (m.length < 6) return 0.5
  const r = parseInt(m.slice(0, 2), 16) / 255
  const g = parseInt(m.slice(2, 4), 16) / 255
  const b = parseInt(m.slice(4, 6), 16) / 255
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function chromaOfHex(hex: string): { c: number; h: number } {
  const m = hex.replace('#', '')
  if (m.length < 6) return { c: 0, h: 0 }
  const r = parseInt(m.slice(0, 2), 16) / 255
  const g = parseInt(m.slice(2, 4), 16) / 255
  const b = parseInt(m.slice(4, 6), 16) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const c = max - min
  let h = 0
  if (c !== 0) {
    if (max === r) h = ((g - b) / c) % 6
    else if (max === g) h = (b - r) / c + 2
    else h = (r - g) / c + 4
  }
  return { c, h: h * 60 }
}

export function colorObservationFromRgb(rgb: RGB, originalName: string | null): ColorObservation {
  const hex = rgbToHex(rgb.r, rgb.g, rgb.b, rgb.a)
  const { c, h } = chromaOfHex(hex)
  return {
    value: hex,
    originalName,
    uses: 1,
    luminance: lumOfHex(hex),
    chroma: c,
    hue: h
  }
}

const SEMANTIC_COLORS = ['primary', 'secondary', 'tertiary', 'accent']

/**
 * Collapse observations that share the same hex. Sums uses and keeps the best
 * variable source name (highest-use binding wins).
 */
export function mergeColorObservationsByHex(observations: ColorObservation[]): ColorObservation[] {
  if (observations.length === 0) return []
  const groups = new Map<string, ColorObservation[]>()
  for (const obs of observations) {
    const hex = normalizeHex(obs.value)
    const list = groups.get(hex) ?? []
    list.push({ ...obs, value: hex })
    groups.set(hex, list)
  }
  const merged: ColorObservation[] = []
  for (const group of Array.from(groups.values())) {
    const sorted = [...group].sort((a, b) => b.uses - a.uses)
    const named = sorted.filter((o) => o.originalName)
    const best = named[0] ?? sorted[0]
    merged.push({
      value: best.value,
      originalName: best.originalName,
      uses: group.reduce((sum: number, o: ColorObservation) => sum + o.uses, 0),
      luminance: best.luminance,
      chroma: best.chroma,
      hue: best.hue
    })
  }
  return merged
}

/** Assign deterministic names to colors after collection. */
export function nameColors(observations: ColorObservation[]): ColorToken[] {
  if (observations.length === 0) return []

  /* Stable sort by hex value first to avoid name churn between runs with same values. */
  const sorted = [...observations].sort((a, b) => {
    if (b.uses !== a.uses) return b.uses - a.uses
    return a.value.localeCompare(b.value)
  })

  const named: ColorToken[] = []
  const usedNames = new Set<string>()
  let semanticIndex = 0
  for (const obs of sorted) {
    const name = pickColorName(obs, usedNames, semanticIndex)
    if (!obs.originalName && SEMANTIC_COLORS.includes(name)) semanticIndex += 1
    usedNames.add(name)
    named.push({
      name,
      value: obs.value,
      originalName: obs.originalName,
      uses: obs.uses
    })
  }

  return named
}

function pickColorName(obs: ColorObservation, used: Set<string>, semanticIndex: number): TokenName {
  if (obs.originalName) {
    const k = kebabFromVariableName(obs.originalName)
    return ensureUnique(k, used)
  }
  /* Neutral: very light or very dark with low chroma. */
  if (obs.chroma <= 0.08) {
    if (obs.luminance >= 0.85 && !used.has('surface')) return 'surface'
    if (obs.luminance <= 0.18 && !used.has('on-surface')) return 'on-surface'
    if (obs.luminance >= 0.5 && !used.has('surface-variant')) return 'surface-variant'
    if (!used.has('outline')) return 'outline'
  }
  /* Error-ish: high chroma red. */
  if (obs.chroma > 0.4 && (obs.hue < 20 || obs.hue > 340) && !used.has('error')) return 'error'
  /* Otherwise assign next semantic slot. */
  if (semanticIndex < SEMANTIC_COLORS.length) {
    const candidate = SEMANTIC_COLORS[semanticIndex]
    if (!used.has(candidate)) return candidate
  }
  return ensureUnique(`color-${used.size + 1}`, used)
}

function ensureUnique(base: string, used: Set<string>): string {
  if (!used.has(base)) return base
  let i = 2
  while (used.has(`${base}-${i}`)) i += 1
  return `${base}-${i}`
}

export type TypographyObservation = {
  fontFamily: string
  fontStyle: string
  fontWeight: number
  fontSize: number
  lineHeight: TypographyToken['lineHeight']
  letterSpacing: TypographyToken['letterSpacing']
  textCase: TypographyToken['textCase']
  textDecoration: TypographyToken['textDecoration']
  originalName: string | null
  uses: number
}

const TYPE_SIZE_TIERS: Array<{ min: number; name: TokenName }> = [
  { min: 48, name: 'display-lg' },
  { min: 36, name: 'display-md' },
  { min: 28, name: 'headline-lg' },
  { min: 22, name: 'headline-md' },
  { min: 18, name: 'headline-sm' },
  { min: 16, name: 'body-lg' },
  { min: 14, name: 'body-md' },
  { min: 12, name: 'body-sm' },
  { min: 0, name: 'label-sm' }
]

export function nameTypography(observations: TypographyObservation[]): TypographyToken[] {
  if (observations.length === 0) return []
  const sorted = [...observations].sort((a, b) => {
    if (b.fontSize !== a.fontSize) return b.fontSize - a.fontSize
    return b.uses - a.uses
  })
  const used = new Set<string>()
  const out: TypographyToken[] = []
  for (const t of sorted) {
    const name = pickTypographyName(t, used)
    used.add(name)
    out.push({
      name,
      fontFamily: t.fontFamily,
      fontStyle: t.fontStyle,
      fontWeight: t.fontWeight,
      fontSize: t.fontSize,
      lineHeight: t.lineHeight,
      letterSpacing: t.letterSpacing,
      textCase: t.textCase,
      textDecoration: t.textDecoration,
      originalName: t.originalName,
      uses: t.uses
    })
  }
  return out
}

function pickTypographyName(obs: TypographyObservation, used: Set<string>): TokenName {
  if (obs.originalName) {
    const k = kebabFromVariableName(obs.originalName)
    return ensureUnique(k, used)
  }
  for (const tier of TYPE_SIZE_TIERS) {
    if (obs.fontSize >= tier.min && !used.has(tier.name)) return tier.name
  }
  return ensureUnique(`text-${used.size + 1}`, used)
}

export type ScalarObservation = { value: number; originalName: string | null; uses: number }

const SCALE_NAMES = ['none', 'xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl']

export function nameSpacing(observations: ScalarObservation[]): SpacingToken[] {
  const cleaned = observations.filter((o) => o.value >= 0)
  if (cleaned.length === 0) return []
  /* De-dup by value. */
  const map = new Map<number, ScalarObservation>()
  for (const o of cleaned) {
    const k = round(o.value, 2)
    const existing = map.get(k)
    if (existing) {
      existing.uses += o.uses
      if (!existing.originalName && o.originalName) existing.originalName = o.originalName
    } else map.set(k, { ...o, value: k })
  }
  const sorted: ScalarObservation[] = Array.from(map.values()).sort((a, b) => a.value - b.value)
  const used = new Set<string>()
  const out: SpacingToken[] = []
  let scaleIdx = 0
  for (const o of sorted) {
    const name = o.originalName
      ? ensureUnique(kebabFromVariableName(o.originalName), used)
      : pickScaleName(SCALE_NAMES, scaleIdx, used)
    used.add(name)
    if (!o.originalName) scaleIdx += 1
    out.push({ name, value: o.value, uses: o.uses })
  }
  return out
}

const ROUND_NAMES = ['none', 'sm', 'md', 'lg', 'xl', '2xl', 'full']

export function nameRounded(observations: ScalarObservation[]): SpacingToken[] {
  const cleaned = observations.filter((o) => o.value >= 0)
  if (cleaned.length === 0) return []
  const map = new Map<number, ScalarObservation>()
  for (const o of cleaned) {
    const k = round(o.value, 2)
    const existing = map.get(k)
    if (existing) {
      existing.uses += o.uses
      if (!existing.originalName && o.originalName) existing.originalName = o.originalName
    } else map.set(k, { ...o, value: k })
  }
  const sorted: ScalarObservation[] = Array.from(map.values()).sort((a, b) => a.value - b.value)
  const used = new Set<string>()
  const out: SpacingToken[] = []
  let scaleIdx = 0
  for (const o of sorted) {
    let name: string
    if (o.originalName) {
      name = ensureUnique(kebabFromVariableName(o.originalName), used)
    } else if (o.value >= 9999) {
      name = ensureUnique('full', used)
    } else {
      name = pickScaleName(ROUND_NAMES, scaleIdx, used)
      scaleIdx += 1
    }
    used.add(name)
    out.push({ name, value: o.value, uses: o.uses })
  }
  return out
}

function pickScaleName(scale: string[], idx: number, used: Set<string>): string {
  if (idx < scale.length) {
    const c = scale[idx]
    if (!used.has(c)) return c
  }
  return ensureUnique(`step-${idx + 1}`, used)
}
