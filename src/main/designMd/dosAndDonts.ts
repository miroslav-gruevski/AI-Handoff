import type { DesignMdModel } from '../../shared/designMd'

export function buildDosAndDonts(model: DesignMdModel): string[] {
  const lines: string[] = []
  lines.push("## Do's and Don'ts")
  lines.push('')

  const rules: string[] = []

  if (model.colors.length > 0) {
    const top = [...model.colors].sort((a, b) => b.uses - a.uses)[0]
    rules.push(`Do use \`{colors.${top.name}}\` as the dominant color (${top.uses} uses on canvas).`)
    if (model.colors.length > 4) {
      rules.push(`Do stick to the ${model.colors.length} colors in this file. Do not invent new hex values.`)
    }
  }

  if (model.typography.length > 0) {
    const families = new Set(model.typography.map((t) => t.fontFamily))
    if (families.size <= 2) {
      rules.push(`Do use only these font families: ${Array.from(families).join(', ')}.`)
    }
    const weights = new Set(model.typography.map((t) => t.fontWeight))
    if (weights.size <= 3) {
      rules.push(`Do limit font weights to: ${Array.from(weights).sort((a, b) => a - b).join(', ')}.`)
    } else {
      rules.push('Do not add extra font weights beyond the typography tokens in this file.')
    }
  }

  if (model.spacing.length > 0) {
    const values = model.spacing.map((s) => s.value).sort((a, b) => a - b)
    rules.push(`Do use the spacing scale (${values.join(', ')}px) for padding and gaps.`)
    rules.push('Do not use arbitrary spacing values outside the scale.')
  }

  if (model.rounded.length > 0) {
    const maxR = Math.max(...model.rounded.map((r) => r.value))
    if (maxR <= 8) {
      rules.push('Do keep corner radii subtle and consistent with the rounded tokens.')
    }
    rules.push("Don't mix sharp corners with rounded tokens on the same screen unless the Figma file does.")
  }

  if (model.shadows.length === 0) {
    rules.push('Do rely on flat fills and borders for hierarchy. This file has no shadow tokens.')
  } else {
    rules.push('Do use only the shadow tokens listed under Elevation.')
  }

  const components = model.components.filter((c) => !c.isIcon && c.uses > 0)
  if (components.length > 0) {
    rules.push('Do reuse Figma components from the Components section instead of rebuilding from scratch.')
  }

  rules.push('Do match layout footprints and auto-layout direction from SCREEN.md when building a single screen.')

  if (rules.length === 0) {
    lines.push('_No heuristics generated. Follow the token tables above._')
  } else {
    for (const r of rules.slice(0, 10)) lines.push(`- ${r}`)
  }
  lines.push('')
  return lines
}
