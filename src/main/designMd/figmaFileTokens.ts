/**
 * Reads variables and local styles published in the Figma file (library tokens),
 * separate from tokens inferred by walking the canvas.
 */

import type { FigmaFileCatalog, FigmaFileStyle, FigmaFileVariable } from '../../shared/designMd'
import type { Budget } from '../limits'

import { rgbToHex, round } from './format'

const MAX_VARIABLES = 250
const MAX_PAINT_STYLES = 80
const MAX_TEXT_STYLES = 80
const MAX_ALIAS_DEPTH = 8

export async function collectFigmaFileCatalog(budget: Budget): Promise<FigmaFileCatalog> {
  const variables: FigmaFileVariable[] = []
  const paintStyles: FigmaFileStyle[] = []
  const textStyles: FigmaFileStyle[] = []
  let truncated = false

  try {
    const [collections, localVars, paints, texts] = await Promise.all([
      figma.variables.getLocalVariableCollectionsAsync(),
      figma.variables.getLocalVariablesAsync(),
      figma.getLocalPaintStylesAsync(),
      figma.getLocalTextStylesAsync()
    ])

    const collectionName = new Map(collections.map((c) => [c.id, c.name]))
    const defaultMode = new Map(
      collections.map((c) => [c.id, c.defaultModeId ?? Object.keys(c.modes)[0] ?? ''])
    )
    const varById = new Map(localVars.map((v) => [v.id, v]))

    const sortedVars = [...localVars].sort((a, b) => {
      const ca = collectionName.get(a.variableCollectionId) ?? ''
      const cb = collectionName.get(b.variableCollectionId) ?? ''
      if (ca !== cb) return ca.localeCompare(cb)
      return a.name.localeCompare(b.name)
    })

    for (const v of sortedVars) {
      if (budget.shouldAbort()) break
      if (variables.length >= MAX_VARIABLES) {
        truncated = true
        break
      }
      const modeId = defaultMode.get(v.variableCollectionId) ?? ''
      variables.push({
        collection: collectionName.get(v.variableCollectionId) ?? 'Variables',
        name: v.name,
        type: v.resolvedType,
        value: formatVariableValue(v, modeId, varById),
        scopes: v.scopes.length > 0 ? v.scopes.join(', ') : 'ALL'
      })
    }

    const sortedPaints = [...paints].sort((a, b) => a.name.localeCompare(b.name))
    for (const s of sortedPaints) {
      if (budget.shouldAbort()) break
      if (paintStyles.length >= MAX_PAINT_STYLES) {
        truncated = true
        break
      }
      paintStyles.push({
        name: s.name,
        kind: 'PAINT',
        summary: summarizePaintStyle(s)
      })
    }

    const sortedTexts = [...texts].sort((a, b) => a.name.localeCompare(b.name))
    for (const s of sortedTexts) {
      if (budget.shouldAbort()) break
      if (textStyles.length >= MAX_TEXT_STYLES) {
        truncated = true
        break
      }
      textStyles.push({
        name: s.name,
        kind: 'TEXT',
        summary: summarizeTextStyle(s)
      })
    }
  } catch {
    budget.warn('Could not read variables or local styles from this file.')
  }

  return { variables, paintStyles, textStyles, truncated }
}

function formatVariableValue(
  variable: Variable,
  modeId: string,
  varById: Map<string, Variable>
): string {
  let raw: VariableValue | undefined = variable.valuesByMode[modeId]
  if (raw === undefined) {
    const first = Object.keys(variable.valuesByMode)[0]
    raw = first ? variable.valuesByMode[first] : undefined
  }
  let depth = 0
  while (raw && isAlias(raw)) {
    if (depth >= MAX_ALIAS_DEPTH) return 'alias (depth limit)'
    const target = varById.get(raw.id)
    if (!target) return 'alias (missing)'
    raw = target.valuesByMode[modeId] ?? target.valuesByMode[Object.keys(target.valuesByMode)[0] ?? '']
    depth += 1
  }
  return stringifyVariableValue(raw, variable.resolvedType)
}

function isAlias(v: VariableValue): v is VariableAlias {
  return typeof v === 'object' && v !== null && 'type' in v && (v as VariableAlias).type === 'VARIABLE_ALIAS'
}

function stringifyVariableValue(raw: VariableValue | undefined, type: VariableResolvedDataType): string {
  if (raw === undefined) return '—'
  if (typeof raw === 'boolean') return raw ? 'true' : 'false'
  if (typeof raw === 'number') return type === 'FLOAT' ? `${round(raw, 4)}` : String(raw)
  if (typeof raw === 'string') return raw
  if (typeof raw === 'object' && raw !== null && 'r' in raw) {
    const c = raw as { r: number; g: number; b: number; a?: number }
    return rgbToHex(c.r, c.g, c.b, typeof c.a === 'number' ? c.a : 1)
  }
  return String(raw)
}

function summarizePaintStyle(style: PaintStyle): string {
  const paints = style.paints
  if (!Array.isArray(paints) || paints.length === 0) return 'empty'
  const p = paints.find((x) => x.visible !== false) ?? paints[0]
  if (p.type === 'SOLID') {
    const a = typeof p.opacity === 'number' ? p.opacity : 1
    return rgbToHex(p.color.r, p.color.g, p.color.b, a)
  }
  return p.type.toLowerCase()
}

function summarizeTextStyle(style: TextStyle): string {
  const parts = [style.fontName.family, style.fontName.style, `${style.fontSize}px`]
  if (style.lineHeight && style.lineHeight.unit !== 'AUTO') {
    const lh =
      style.lineHeight.unit === 'PERCENT'
        ? `${style.lineHeight.value}%`
        : `${style.lineHeight.value}px`
    parts.push(`lh ${lh}`)
  }
  return parts.join(' · ')
}
