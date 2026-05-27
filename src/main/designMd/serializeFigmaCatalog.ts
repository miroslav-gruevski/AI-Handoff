/**
 * Markdown section for variables and local styles published in the Figma file.
 */

import type { FigmaFileCatalog } from '../../shared/designMd'

export function appendFigmaFileTokensSection(lines: string[], catalog: FigmaFileCatalog | null): void {
  lines.push('## Figma file tokens')
  lines.push('')
  lines.push(
    'Variables and local styles defined in this file. Token tables below are inferred from what appears on the canvas during the scan.'
  )
  lines.push('')

  if (!catalog) {
    lines.push('_Could not load the Figma token library for this file._')
    lines.push('')
    return
  }

  const hasAny =
    catalog.variables.length > 0 || catalog.paintStyles.length > 0 || catalog.textStyles.length > 0

  if (!hasAny) {
    lines.push('_No local variables or styles are published in this file._')
    lines.push('')
    return
  }

  if (catalog.truncated) {
    lines.push(
      '_Listing is capped for size. Open Variables and local styles in Figma for the full library._'
    )
    lines.push('')
  }

  appendVariablesSubsection(lines, catalog)
  appendPaintStylesSubsection(lines, catalog)
  appendTextStylesSubsection(lines, catalog)
}

function appendVariablesSubsection(lines: string[], catalog: FigmaFileCatalog): void {
  if (catalog.variables.length === 0) return

  const byCollection = new Map<string, typeof catalog.variables>()
  for (const v of catalog.variables) {
    const list = byCollection.get(v.collection) ?? []
    list.push(v)
    byCollection.set(v.collection, list)
  }

  lines.push('### Variables')
  lines.push('')

  for (const [collection, vars] of Array.from(byCollection.entries()).sort((a, b) =>
    a[0].localeCompare(b[0])
  )) {
    lines.push(`#### ${collection}`)
    lines.push('')
    lines.push('| Name | Type | Value | Scopes |')
    lines.push('| --- | --- | --- | --- |')
    for (const v of vars) {
      lines.push(
        `| \`${escapeCell(v.name)}\` | ${v.type} | \`${escapeCell(v.value)}\` | ${escapeCell(v.scopes)} |`
      )
    }
    lines.push('')
  }
}

function appendPaintStylesSubsection(lines: string[], catalog: FigmaFileCatalog): void {
  if (catalog.paintStyles.length === 0) return
  lines.push('### Color styles')
  lines.push('')
  lines.push('| Style | Value |')
  lines.push('| --- | --- |')
  for (const s of catalog.paintStyles) {
    lines.push(`| \`${escapeCell(s.name)}\` | \`${escapeCell(s.summary)}\` |`)
  }
  lines.push('')
}

function appendTextStylesSubsection(lines: string[], catalog: FigmaFileCatalog): void {
  if (catalog.textStyles.length === 0) return
  lines.push('### Text styles')
  lines.push('')
  lines.push('| Style | Spec |')
  lines.push('| --- | --- |')
  for (const s of catalog.textStyles) {
    lines.push(`| \`${escapeCell(s.name)}\` | ${escapeCell(s.summary)} |`)
  }
  lines.push('')
}

function escapeCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\n/g, ' ')
}
