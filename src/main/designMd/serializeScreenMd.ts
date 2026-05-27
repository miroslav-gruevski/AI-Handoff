/**
 * SCREEN.md serializer (selection mode). Spec-aligned YAML for used tokens,
 * hierarchy, visuals, and component callouts.
 */

import type { DesignMdModel } from '../../shared/designMd'
import type { SpecImageFile } from '../../shared/specImages'

import { appendSpecFrontMatter } from './specYaml'
import { renderScreenTree } from './screenTree'
import { buildVerifyChecklist } from './verifyChecklist'
import { ensureTrailingNewline } from './yamlUtils'

export type SerializeScreenOptions = {
  warnings: string[]
  images?: SpecImageFile[]
}

export function serializeScreenMd(model: DesignMdModel, options: SerializeScreenOptions): string {
  const lines: string[] = []
  const primaryScreen = model.screens[0]
  const packImages = options.images ?? []
  const sectionImages = packImages.filter((i) => i.role === 'section')

  lines.push('---')
  appendSpecFrontMatter(lines, model, {
    docKind: 'SCREEN.md',
    screen: primaryScreen
      ? {
          name: primaryScreen.name,
          pageName: model.pageName,
          device: primaryScreen.device,
          width: primaryScreen.width,
          height: primaryScreen.height
        }
      : undefined
  })
  lines.push('---')
  lines.push('')

  const screenName = primaryScreen?.name ?? model.fileName
  lines.push(`# ${screenName}`)
  lines.push('')
  appendScreenIntro(lines, sectionImages.length > 0)

  if (model.thumbnailDataUri) {
    lines.push(`![Overview of ${screenName}](${model.thumbnailDataUri})`)
    lines.push('')
    if (sectionImages.length > 0) {
      lines.push(
        '_Overview is height-capped. Use the visual map and `assets/` files from the visual pack for full sections._'
      )
      lines.push('')
    }
  }

  appendScreenTree(lines, model)
  appendInstanceCallouts(lines, model)
  appendVisualMap(lines, sectionImages)
  for (const line of buildVerifyChecklist(model)) lines.push(line)
  appendWarningsSection(lines, options.warnings)

  return ensureTrailingNewline(lines.join('\n'))
}

function appendScreenIntro(lines: string[], hasPackAssets: boolean): void {
  if (hasPackAssets) {
    lines.push(
      'Layout and tokens for this screen. Section PNGs ship in `assets/` (unzip the visual pack; see README.md there).'
    )
  } else {
    lines.push(
      'Layout and tokens for this screen. Use DESIGN.md when you need the full file catalog.'
    )
  }
  lines.push('')
}

function appendScreenTree(lines: string[], model: DesignMdModel): void {
  const primary = model.screens[0]
  if (!primary) return
  lines.push('## Screen hierarchy')
  lines.push('')
  for (const line of renderScreenTree(model, primary.rootNodeStableId)) lines.push(line)
  lines.push('')
}

function appendInstanceCallouts(lines: string[], model: DesignMdModel): void {
  const reused = model.components.filter((c) => c.uses > 0 && !c.isIcon)
  if (reused.length === 0) return
  lines.push('## Components')
  lines.push('')
  for (const c of reused) {
    const variant =
      c.variantAxes.length > 0
        ? ` Variants: ${c.variantAxes.map((a) => `\`${a.name}\``).join(', ')}.`
        : ''
    const desc = c.description ? ` ${c.description.split('\n')[0]}` : ''
    lines.push(`- \`{components.${c.name}}\` × ${c.uses}.${desc}${variant}`)
    const p = c.props
    if (p.backgroundColor || p.typography || p.rounded) {
      const bits: string[] = []
      if (p.backgroundColor) bits.push(`bg ${p.backgroundColor}`)
      if (p.typography) bits.push(`type ${p.typography}`)
      if (p.rounded) bits.push(`radius ${p.rounded}`)
      lines.push(`  - ${bits.join(', ')}`)
    }
  }
  lines.push('')
}

function appendVisualMap(lines: string[], images: SpecImageFile[]): void {
  if (images.length === 0) return
  lines.push('## Visual map')
  lines.push('')
  lines.push('| Section | Y | Asset |')
  lines.push('| --- | ---: | --- |')
  for (const s of images) {
    const path = `assets/${s.fileName}`
    lines.push(`| ${mdCell(s.name)} | ${s.y} | \`${path}\` |`)
  }
  lines.push('')
}

function mdCell(value: string): string {
  return value.replace(/\|/g, '\\|')
}

function appendWarningsSection(lines: string[], warnings: string[]): void {
  if (warnings.length === 0) return
  lines.push('## Generator notes')
  lines.push('')
  for (const w of warnings) lines.push(`- ${w}`)
  lines.push('')
}
