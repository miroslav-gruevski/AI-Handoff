/**
 * DESIGN.md serializer (document mode). Spec-aligned YAML + Handoff markdown extensions.
 */

import type { DesignMdModel } from '../../shared/designMd'

import { buildDosAndDonts } from './dosAndDonts'
import { appendSpecFrontMatter } from './specYaml'
import { appendFigmaFileTokensSection } from './serializeFigmaCatalog'
import { buildVerifyChecklist } from './verifyChecklist'
import { ensureTrailingNewline } from './yamlUtils'

export type SerializeOptions = {
  warnings: string[]
  pagesScanned?: number
}

export function serializeDesignMd(model: DesignMdModel, options: SerializeOptions): string {
  const lines: string[] = []
  lines.push('---')
  appendSpecFrontMatter(lines, model, {
    docKind: 'DESIGN.md',
    description: `Design system extracted from ${model.fileName}`
  })
  lines.push('---')
  lines.push('')
  lines.push(`# ${model.fileName}`)
  lines.push('')
  lines.push(
    'File-wide token catalog. Use `{colors.name}` and `{typography.name}` in code. Tables below add usage counts and Figma sources.'
  )
  lines.push('')

  appendOverviewSection(lines, model, options)
  appendColorsSection(lines, model)
  appendTypographySection(lines, model)
  appendLayoutSection(lines, model)
  appendElevationSection(lines, model)
  appendShapesSection(lines, model)
  appendComponentsSection(lines, model)
  appendIconsSection(lines, model)
  appendFigmaFileTokensSection(lines, model.figmaCatalog)
  for (const line of buildDosAndDonts(model)) lines.push(line)
  for (const line of buildVerifyChecklist(model)) lines.push(line)
  appendWarningsSection(lines, options.warnings)

  return ensureTrailingNewline(lines.join('\n'))
}

function appendOverviewSection(lines: string[], model: DesignMdModel, options: SerializeOptions): void {
  lines.push('## Overview')
  lines.push('')
  const stats = [
    `${model.colors.length} colors`,
    `${model.typography.length} text styles`,
    `${model.spacing.length} spacing steps`,
    `${model.rounded.length} corner radii`,
    `${model.shadows.length} shadows`,
    `${model.components.length} components`
  ]
  lines.push(stats.join(' · '))
  lines.push('')
  if (model.typography.length > 0) {
    const families = Array.from(new Set(model.typography.map((t) => t.fontFamily)))
    lines.push(`Primary type families: **${families.slice(0, 3).join('**, **')}**.`)
    lines.push('')
  }
  if (options.pagesScanned !== undefined && options.pagesScanned > 0) {
    lines.push(`Pages scanned: **${options.pagesScanned}**`)
    lines.push('')
  }
  if (model.screens.length > 0) {
    lines.push('Sample screens seen during scan:')
    for (const s of model.screens) {
      lines.push(`- ${s.name} (${Math.round(s.width)} × ${Math.round(s.height)}, ${s.device})`)
    }
    lines.push('')
  }
}

function appendColorsSection(lines: string[], model: DesignMdModel): void {
  if (model.colors.length === 0) return
  lines.push('## Colors')
  lines.push('')
  lines.push('| Token | Value | Uses | Figma source |')
  lines.push('| --- | --- | ---: | --- |')
  for (const c of model.colors) {
    lines.push(`| \`{colors.${c.name}}\` | \`${c.value}\` | ${c.uses} | ${c.originalName ?? '_inferred_'} |`)
  }
  lines.push('')
}

function appendTypographySection(lines: string[], model: DesignMdModel): void {
  if (model.typography.length === 0) return
  lines.push('## Typography')
  lines.push('')
  lines.push('| Token | Family | Weight | Size | Line | Tracking | Uses |')
  lines.push('| --- | --- | ---: | ---: | --- | --- | ---: |')
  for (const t of model.typography) {
    const lh = formatLineLabel(t)
    const ls = t.letterSpacing
      ? `${t.letterSpacing.value}${t.letterSpacing.unit === 'PERCENT' ? '%' : 'px'}`
      : 'normal'
    lines.push(`| \`{typography.${t.name}}\` | ${t.fontFamily} | ${t.fontWeight} | ${t.fontSize}px | ${lh} | ${ls} | ${t.uses} |`)
  }
  lines.push('')
}

function formatLineLabel(t: import('../../shared/designMd').TypographyToken): string {
  if (t.lineHeight.value === null || t.lineHeight.unit === 'AUTO') return 'auto'
  if (t.lineHeight.unit === 'PERCENT') return `${t.lineHeight.value}%`
  return `${t.lineHeight.value}px`
}

function appendLayoutSection(lines: string[], model: DesignMdModel): void {
  if (model.spacing.length === 0) return
  lines.push('## Layout')
  lines.push('')
  const values = model.spacing.map((s) => s.value).sort((a, b) => a - b)
  lines.push(`Spacing scale (${values.join(', ')}px).`)
  lines.push('')
  lines.push('| Token | Value | Uses |')
  lines.push('| --- | ---: | ---: |')
  for (const s of model.spacing) {
    lines.push(`| \`{spacing.${s.name}}\` | ${s.value}px | ${s.uses} |`)
  }
  lines.push('')
}

function appendElevationSection(lines: string[], model: DesignMdModel): void {
  if (model.shadows.length === 0) return
  lines.push('## Elevation')
  lines.push('')
  for (const s of model.shadows) {
    lines.push(`- \`{shadows.${s.name}}\`: \`${s.css}\` (${s.uses} uses)`)
  }
  lines.push('')
}

function appendShapesSection(lines: string[], model: DesignMdModel): void {
  if (model.rounded.length === 0) return
  lines.push('## Shapes')
  lines.push('')
  lines.push('| Token | Value | Uses |')
  lines.push('| --- | ---: | ---: |')
  for (const r of model.rounded) {
    lines.push(`| \`{rounded.${r.name}}\` | ${r.value}px | ${r.uses} |`)
  }
  lines.push('')
}

function appendComponentsSection(lines: string[], model: DesignMdModel): void {
  const items = model.components.filter((c) => !c.isIcon)
  if (items.length === 0) return
  lines.push('## Components')
  lines.push('')
  for (const c of items) {
    lines.push(`### \`{components.${c.name}}\``)
    lines.push('')
    if (c.description) {
      lines.push(c.description)
      lines.push('')
    }
    lines.push(`Used **${c.uses}** times on canvas.`)
    lines.push('')
    appendComponentPropsBlock(lines, c)
    if (c.variantAxes.length > 0) {
      lines.push('Variant axes:')
      for (const axis of c.variantAxes) {
        lines.push(`- **${axis.name}**: ${axis.values.map((v) => `\`${v}\``).join(', ')}`)
      }
      lines.push('')
    }
    if (c.documentationLinks.length > 0) {
      lines.push('Docs:')
      for (const d of c.documentationLinks) lines.push(`- ${d}`)
      lines.push('')
    }
  }
}

function appendComponentPropsBlock(lines: string[], c: import('../../shared/designMd').ComponentToken): void {
  const p = c.props
  const keys = Object.keys(p).filter((k) => p[k as keyof typeof p])
  if (keys.length === 0) return
  lines.push('Style tokens:')
  lines.push('')
  if (p.backgroundColor) lines.push(`- backgroundColor: \`${p.backgroundColor}\``)
  if (p.textColor) lines.push(`- textColor: \`${p.textColor}\``)
  if (p.typography) lines.push(`- typography: \`${p.typography}\``)
  if (p.rounded) lines.push(`- rounded: \`${p.rounded}\``)
  if (p.padding) lines.push(`- padding: \`${p.padding}\``)
  if (p.height) lines.push(`- height: \`${p.height}\``)
  if (p.width) lines.push(`- width: \`${p.width}\``)
  lines.push('')
}

function appendIconsSection(lines: string[], model: DesignMdModel): void {
  const icons = model.components.filter((c) => c.isIcon)
  if (icons.length === 0) return
  lines.push('## Icons')
  lines.push('')
  lines.push(icons.map((i) => `\`${i.iconName ?? i.name}\``).join(', '))
  lines.push('')
}

function appendWarningsSection(lines: string[], warnings: string[]): void {
  if (warnings.length === 0) return
  lines.push('## Generator notes')
  lines.push('')
  for (const w of warnings) lines.push(`- ${w}`)
  lines.push('')
}
