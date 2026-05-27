/**
 * Generates the "Must match" checklist appended to SCREEN.md / DESIGN.md so an
 * implementing agent can self-check its output against the spec.
 */

import type { DesignMdModel } from '../../shared/designMd'

export function buildVerifyChecklist(model: DesignMdModel): string[] {
  const lines: string[] = []
  lines.push('## Must match')
  lines.push('')
  if (model.colors.length > 0) {
    lines.push(`- [ ] Use exactly these colors: ${model.colors.map((c) => `\`{colors.${c.name}}\``).join(', ')}.`)
  }
  if (model.typography.length > 0) {
    const sizes = model.typography.map((t) => `\`{typography.${t.name}}\` (${t.fontSize}px / ${t.fontFamily})`).join(', ')
    lines.push(`- [ ] Use exactly these text styles: ${sizes}.`)
  }
  if (model.spacing.length > 0) {
    const scale = model.spacing.map((s) => `${s.name}=${s.value}px`).join(', ')
    lines.push(`- [ ] Use the spacing scale: ${scale}.`)
  }
  if (model.components.length > 0) {
    const names = model.components.map((c) => `\`{components.${c.name}}\``).join(', ')
    lines.push(`- [ ] Reuse these components instead of rebuilding: ${names}.`)
  }
  if (model.screens.length > 0) {
    const dims = model.screens
      .map((s) => `${s.name} (${Math.round(s.width)} × ${Math.round(s.height)}, ${s.device})`)
      .join('; ')
    lines.push(`- [ ] Match the layout footprint: ${dims}.`)
  }
  lines.push('- [ ] Run the generated screens through the design system before merging.')
  lines.push('')
  return lines
}
