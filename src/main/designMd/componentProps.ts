/**
 * Derive DESIGN.md component token props from a representative instance.
 */

import type { ComponentTokenProps, DesignMdModel } from '../../shared/designMd'

import { normalizeHex, rgbToHex } from './format'
import { tokenRef } from './yamlUtils'

export function synthesizeComponentProps(
  node: SceneNode,
  model: DesignMdModel
): ComponentTokenProps {
  const props: ComponentTokenProps = {}
  applyFillProps(node, model, props)
  applyRadiusProps(node, model, props)
  applyPaddingProps(node, props)
  applyTextProps(node, model, props)
  return props
}

function applyFillProps(node: SceneNode, model: DesignMdModel, props: ComponentTokenProps): void {
  if (!('fills' in node)) return
  const fills = (node as GeometryMixin).fills
  if (fills === figma.mixed || !Array.isArray(fills)) return
  for (const p of fills) {
    if (p.visible === false || p.type !== 'SOLID') continue
    const a = typeof p.opacity === 'number' ? p.opacity : 1
    const hex = rgbToHex(p.color.r, p.color.g, p.color.b, a)
    const match = model.colors.find((c) => normalizeHex(c.value) === normalizeHex(hex))
    props.backgroundColor = match ? tokenRef('colors', match.name) : hex
    return
  }
}

function applyRadiusProps(node: SceneNode, model: DesignMdModel, props: ComponentTokenProps): void {
  if (!('cornerRadius' in node)) return
  const r = (node as CornerMixin).cornerRadius
  if (typeof r !== 'number' || r <= 0) return
  const match = model.rounded.find((t) => t.value === Math.round(r))
  props.rounded = match ? tokenRef('rounded', match.name) : `${Math.round(r)}px`
}

type PaddedNode = {
  paddingTop: number
  paddingRight: number
  paddingBottom: number
  paddingLeft: number
}

function applyPaddingProps(node: SceneNode, props: ComponentTokenProps): void {
  if (!('paddingTop' in node)) return
  const n = node as SceneNode & PaddedNode
  const top = Math.round(n.paddingTop)
  const right = Math.round(n.paddingRight)
  const bottom = Math.round(n.paddingBottom)
  const left = Math.round(n.paddingLeft)
  if (top === right && right === bottom && bottom === left) {
    props.padding = `${top}px`
    return
  }
  props.padding = `${top}px ${right}px ${bottom}px ${left}px`
}

function applyTextProps(node: SceneNode, model: DesignMdModel, props: ComponentTokenProps): void {
  if (node.type === 'TEXT') {
    applyTextNodeProps(node, model, props)
    return
  }
  if (!('children' in node)) return
  for (const child of node.children) {
    if (child.type === 'TEXT') {
      applyTextNodeProps(child, model, props)
      return
    }
    if ('children' in child) {
      applyTextProps(child, model, props)
      if (props.typography || props.textColor) return
    }
  }
}

function applyTextNodeProps(node: TextNode, model: DesignMdModel, props: ComponentTokenProps): void {
  const fills = node.fills
  if (fills !== figma.mixed && Array.isArray(fills)) {
    for (const p of fills) {
      if (p.visible === false || p.type !== 'SOLID') continue
      const a = typeof p.opacity === 'number' ? p.opacity : 1
      const hex = rgbToHex(p.color.r, p.color.g, p.color.b, a)
      const match = model.colors.find((c) => normalizeHex(c.value) === normalizeHex(hex))
      props.textColor = match ? tokenRef('colors', match.name) : hex
      break
    }
  }
  const key = typographyKeyFromText(node, model)
  if (key) props.typography = tokenRef('typography', key)
}

function typographyKeyFromText(node: TextNode, model: DesignMdModel): string | null {
  const family = node.fontName !== figma.mixed ? node.fontName.family : null
  const size = node.fontSize !== figma.mixed ? node.fontSize : null
  const weight = node.fontWeight !== figma.mixed ? node.fontWeight : null
  if (!family || size === null || weight === null) return null
  const match = model.typography.find(
    (t) => t.fontFamily === family && t.fontSize === size && t.fontWeight === weight
  )
  return match?.name ?? null
}
