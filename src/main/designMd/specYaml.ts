/**
 * DESIGN.md / SCREEN.md YAML front matter (design-md/0.2).
 * Tokens live here; the markdown body adds tables, hierarchy, and notes.
 */

import type { ComponentToken, DesignMdModel, TypographyToken } from '../../shared/designMd'

import { yamlKey, yamlString } from './yamlUtils'

export type SpecFrontMatterOptions = {
  docKind: 'DESIGN.md' | 'SCREEN.md'
  description?: string
  screen?: {
    name: string
    pageName: string | null
    device: string
    width: number
    height: number
  }
}

export function appendSpecFrontMatter(lines: string[], model: DesignMdModel, options: SpecFrontMatterOptions): void {
  lines.push('handoff_schema: design-md/0.2')
  lines.push(`generator: ${yamlString('AI Handoff')}`)
  lines.push(`generated_at: ${yamlString(model.generatedAt)}`)
  lines.push(`name: ${yamlString(options.screen?.name ?? model.fileName)}`)

  if (options.docKind === 'DESIGN.md' && options.description) {
    lines.push(`description: ${yamlString(options.description)}`)
  }

  if (options.screen) {
    lines.push(`file: ${yamlString(model.fileName)}`)
    const pageName = options.screen.pageName ?? model.pageName
    if (pageName) lines.push(`page: ${yamlString(pageName)}`)
    lines.push(`device: ${options.screen.device}`)
    lines.push(`width: ${Math.round(options.screen.width)}`)
    lines.push(`height: ${Math.round(options.screen.height)}`)
  } else if (model.pageName) {
    lines.push(`page: ${yamlString(model.pageName)}`)
  }

  lines.push('')

  appendSpecColors(lines, model)
  appendSpecTypography(lines, model)
  appendSpecSpacing(lines, model)
  appendSpecRounded(lines, model)
  appendSpecComponents(lines, model)
}

function appendSpecColors(lines: string[], model: DesignMdModel): void {
  if (model.colors.length === 0) return
  lines.push('colors:')
  for (const c of model.colors) {
    lines.push(`  ${yamlKey(c.name)}: ${yamlString(c.value)}`)
  }
  lines.push('')
}

function appendSpecTypography(lines: string[], model: DesignMdModel): void {
  if (model.typography.length === 0) return
  lines.push('typography:')
  for (const t of model.typography) {
    lines.push(`  ${yamlKey(t.name)}:`)
    lines.push(`    fontFamily: ${yamlString(t.fontFamily)}`)
    lines.push(`    fontSize: ${t.fontSize}px`)
    lines.push(`    fontWeight: ${t.fontWeight}`)
    const lh = formatSpecLineHeight(t)
    lines.push(`    lineHeight: ${lh}`)
    const ls = formatSpecLetterSpacing(t)
    if (ls) lines.push(`    letterSpacing: ${ls}`)
  }
  lines.push('')
}

function formatSpecLineHeight(t: TypographyToken): string {
  if (t.lineHeight.value === null || t.lineHeight.unit === 'AUTO') {
    return String(roundLineHeightRatio(t))
  }
  if (t.lineHeight.unit === 'PERCENT') {
    return String(round(t.lineHeight.value / 100, 3))
  }
  return `${t.lineHeight.value}px`
}

function roundLineHeightRatio(t: TypographyToken): number {
  if (t.fontSize <= 0) return 1.2
  return round((t.fontSize * 1.2) / t.fontSize, 2)
}

function formatSpecLetterSpacing(t: TypographyToken): string | null {
  if (!t.letterSpacing) return null
  if (t.letterSpacing.unit === 'PERCENT') {
    return `${round(t.letterSpacing.value / 100, 4)}em`
  }
  return `${t.letterSpacing.value}px`
}

function round(n: number, digits: number): number {
  const f = Math.pow(10, digits)
  return Math.round(n * f) / f
}

function appendSpecSpacing(lines: string[], model: DesignMdModel): void {
  if (model.spacing.length === 0) return
  lines.push('spacing:')
  for (const s of model.spacing) {
    lines.push(`  ${yamlKey(s.name)}: ${s.value}px`)
  }
  lines.push('')
}

function appendSpecRounded(lines: string[], model: DesignMdModel): void {
  if (model.rounded.length === 0) return
  lines.push('rounded:')
  for (const r of model.rounded) {
    lines.push(`  ${yamlKey(r.name)}: ${r.value}px`)
  }
  lines.push('')
}

function appendSpecComponents(lines: string[], model: DesignMdModel): void {
  const entries = model.components.filter((c) => !c.isIcon && hasComponentProps(c))
  if (entries.length === 0) return
  lines.push('components:')
  for (const c of entries) {
    lines.push(`  ${yamlKey(c.name)}:`)
    appendComponentPropLines(lines, c, '    ')
  }
  lines.push('')
}

function hasComponentProps(c: ComponentToken): boolean {
  const p = c.props
  return Boolean(
    p.backgroundColor ||
      p.textColor ||
      p.typography ||
      p.rounded ||
      p.padding ||
      p.height ||
      p.width
  )
}

function appendComponentPropLines(lines: string[], c: ComponentToken, indent: string): void {
  const p = c.props
  if (p.backgroundColor) lines.push(`${indent}backgroundColor: ${formatPropValue(p.backgroundColor)}`)
  if (p.textColor) lines.push(`${indent}textColor: ${formatPropValue(p.textColor)}`)
  if (p.typography) lines.push(`${indent}typography: ${formatPropValue(p.typography)}`)
  if (p.rounded) lines.push(`${indent}rounded: ${formatPropValue(p.rounded)}`)
  if (p.padding) lines.push(`${indent}padding: ${formatPropValue(p.padding)}`)
  if (p.height) lines.push(`${indent}height: ${formatPropValue(p.height)}`)
  if (p.width) lines.push(`${indent}width: ${formatPropValue(p.width)}`)
}

function formatPropValue(value: string): string {
  if (value.startsWith('{')) return value
  if (/^\d+(\.\d+)?px$/.test(value)) return value
  if (value.startsWith('#')) return yamlString(value)
  return yamlString(value)
}
