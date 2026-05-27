/**
 * Render a condensed node-tree section for SCREEN.md. Indented, token-referencing,
 * with annotations and variant props inline. Pure: takes the model and a root id.
 */

import type { DesignMdModel, ScreenNodeRecord } from '../../shared/designMd'

import { indent, pxLabel } from './format'

const MAX_TREE_DEPTH = 6

export function renderScreenTree(model: DesignMdModel, rootStableId: string): string[] {
  const lines: string[] = []
  const root = model.nodes.get(rootStableId)
  if (!root) return lines
  renderNode(model, root, 0, lines)
  return lines
}

function renderNode(model: DesignMdModel, node: ScreenNodeRecord, depth: number, lines: string[]): void {
  if (depth > MAX_TREE_DEPTH) {
    lines.push(`${indent(depth)}- … (subtree truncated)`)
    return
  }
  const header = headerFor(node)
  lines.push(`${indent(depth)}- ${header}`)
  const meta = metaLines(node)
  for (const m of meta) lines.push(`${indent(depth + 1)}- ${m}`)
  if (node.children.length === 0) return
  for (const childId of node.children) {
    const child = model.nodes.get(childId)
    if (!child) continue
    renderNode(model, child, depth + 1, lines)
  }
}

function headerFor(node: ScreenNodeRecord): string {
  const tag = patternTag(node)
  if (node.type === 'TEXT' && node.text) {
    const preview = truncate(node.text, 80)
    return `${tag} **${escape(node.name)}** \`"${escape(preview)}"\``
  }
  if (node.instanceOf) {
    const variants =
      node.variantProps && node.variantProps.length > 0
        ? ` (${node.variantProps.map((v) => `${v.name}=${v.value}`).join(', ')})`
        : ''
    return `${tag} **${escape(node.name)}** ${node.instanceOf}${variants}`
  }
  return `${tag} **${escape(node.name)}**`
}

function patternTag(node: ScreenNodeRecord): string {
  return `[\`${node.pattern}\`]`
}

function metaLines(node: ScreenNodeRecord): string[] {
  const out: string[] = []
  if (node.layout !== 'NONE') {
    const parts: string[] = []
    parts.push(`layout=${node.layout.toLowerCase()}`)
    if (typeof node.gap === 'number' && node.gap > 0) parts.push(`gap=${pxLabel(node.gap)}`)
    const padding = paddingShorthand(node)
    if (padding) parts.push(`padding=${padding}`)
    if (node.sizing) parts.push(`sizing=${node.sizing.horizontal.toLowerCase()}/${node.sizing.vertical.toLowerCase()}`)
    out.push(parts.join(' · '))
  } else {
    out.push(`size=${pxLabel(node.width)} × ${pxLabel(node.height)}`)
  }
  if (node.backgroundColor || node.textColor || node.borderColor || node.rounded || node.shadow || node.typography) {
    const styleParts: string[] = []
    if (node.backgroundColor) styleParts.push(`bg=${tokenRef('colors', node.backgroundColor)}`)
    if (node.textColor) styleParts.push(`color=${tokenRef('colors', node.textColor)}`)
    if (node.borderColor) {
      const w = typeof node.borderWidth === 'number' && node.borderWidth > 0 ? ` ${pxLabel(node.borderWidth)}` : ''
      styleParts.push(`border=${tokenRef('colors', node.borderColor)}${w}`)
    }
    if (node.rounded) styleParts.push(`rounded=${node.rounded.startsWith('{rounded.') ? node.rounded : tokenRef('rounded', node.rounded)}`)
    if (node.shadow) styleParts.push(`shadow=${tokenRef('shadows', node.shadow)}`)
    if (node.typography) styleParts.push(`type=${tokenRef('typography', node.typography)}`)
    out.push(styleParts.join(' · '))
  }
  if (node.annotation) out.push(`note: ${escape(node.annotation)}`)
  return out
}

function paddingShorthand(node: ScreenNodeRecord): string | null {
  const top = node.paddingTop ?? 0
  const right = node.paddingRight ?? 0
  const bottom = node.paddingBottom ?? 0
  const left = node.paddingLeft ?? 0
  if (top === 0 && right === 0 && bottom === 0 && left === 0) return null
  if (top === bottom && right === left && top === right) return pxLabel(top)
  if (top === bottom && right === left) return `${pxLabel(top)} ${pxLabel(right)}`
  return `${pxLabel(top)} ${pxLabel(right)} ${pxLabel(bottom)} ${pxLabel(left)}`
}

function tokenRef(group: string, name: string): string {
  if (name.startsWith('{')) return name
  return `{${group}.${name}}`
}

function escape(s: string): string {
  return s.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')
}

function truncate(s: string, n: number): string {
  if (s.length <= n) return s
  return `${s.slice(0, n - 1)}…`
}
