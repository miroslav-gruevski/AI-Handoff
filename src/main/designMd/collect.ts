/**
 * Single-pass walker over a set of roots. Produces a `DesignMdModel` that the
 * serializers turn into either SCREEN.md or DESIGN.md. No async work happens here;
 * variable / style / main-component IDs are recorded so `resolve.ts` can batch them.
 */

import type {
  ColorToken,
  DesignMdModel,
  ScreenNodeRecord,
  ScreenRoot,
  TokenName
} from '../../shared/designMd'

import type { Budget } from '../limits'
import { maybeYield } from '../yielder'
import { ensureStableId, walkStableId } from '../stableIds'

import { deviceClassFromWidth, normalizeHex, round } from './format'
import { detectPattern, type IntentPattern } from './intent'
import {
  colorObservationFromRgb,
  mergeColorObservationsByHex,
  nameColors,
  nameRounded,
  nameSpacing,
  nameTypography,
  type ColorObservation,
  type ScalarObservation,
  type TypographyObservation
} from './tokens'

export type CollectorOptions = {
  /** Maximum depth to walk into each root. */
  maxDepth: number
  /** Maximum children rendered per node in the screen tree. Excess children are summarised. */
  maxChildrenPerNode: number
  /** Maximum text length captured per TEXT node (chars). */
  maxTextLength: number
  /** When true, record per-node screen records (screen mode). */
  recordNodes: boolean
  /** Hard cap on nodes visited per run (keeps large screens fast). */
  maxNodes: number
  /** Yield to the host every N nodes so the UI stays responsive. */
  yieldEveryNodes: number
}

export const DEFAULT_COLLECTOR_OPTIONS: CollectorOptions = {
  maxDepth: 6,
  maxChildrenPerNode: 24,
  maxTextLength: 200,
  recordNodes: true,
  maxNodes: 1_200,
  yieldEveryNodes: 50
}

/** Tighter limits for selection / SCREEN.md runs. */
export const SCREEN_COLLECTOR_OPTIONS: CollectorOptions = {
  ...DEFAULT_COLLECTOR_OPTIONS,
  maxDepth: 6,
  maxChildrenPerNode: 24,
  maxNodes: 1_200,
  recordNodes: true
}

/** IDs collected during the walk that need an async resolve pass. */
export type PendingResolves = {
  /** Variable ids referenced by bound paint / text / number tokens. */
  variableIds: Set<string>
  /** Style ids (paint / text / effect). */
  styleIds: Set<string>
  /** Main component ids for INSTANCE nodes (resolved via getMainComponentAsync). */
  instanceIds: Set<string>
  /** COMPONENT_SET ids worth resolving for variant matrices. */
  componentSetIds: Set<string>
}

export type ScreenInput = {
  /** Roots to record under one ScreenRoot. The first becomes the screen's "primary" root. */
  roots: SceneNode[]
  /** Optional page name override (when iterating multiple pages in document mode). */
  pageName?: string
}

export type InstanceObservation = {
  name: string
  uses: number
  variantProps: Array<{ name: string; value: string }>
  /** Live INSTANCE node reference; first one wins. Used by the async resolver. */
  sampleInstance: InstanceNode
}

export type CollectorState = {
  options: CollectorOptions
  colorMap: Map<string, ColorObservation>
  typographyMap: Map<string, TypographyObservation>
  spacingMap: Map<number, ScalarObservation>
  roundedMap: Map<number, ScalarObservation>
  shadowMap: Map<string, { name: TokenName; css: string; uses: number }>
  instances: Map<string, InstanceObservation>
  componentSets: Set<string>
  pendingResolves: PendingResolves
  screens: ScreenRoot[]
  nodes: Map<string, ScreenNodeRecord>
  nodesVisited: number
  walkTruncated: boolean
  childrenTruncated: boolean
}

export type WalkProgress = {
  budget: Budget
  onTick: (visited: number, cap: number) => void
}

export function createState(options: CollectorOptions = DEFAULT_COLLECTOR_OPTIONS): CollectorState {
  return {
    options,
    colorMap: new Map(),
    typographyMap: new Map(),
    spacingMap: new Map(),
    roundedMap: new Map(),
    shadowMap: new Map(),
    instances: new Map(),
    componentSets: new Set(),
    pendingResolves: {
      variableIds: new Set(),
      styleIds: new Set(),
      instanceIds: new Set(),
      componentSetIds: new Set()
    },
    screens: [],
    nodes: new Map(),
    nodesVisited: 0,
    walkTruncated: false,
    childrenTruncated: false
  }
}

/** Surface walk limits on the budget after collection. */
export function applyCollectWarnings(state: CollectorState, budget: Budget): void {
  if (state.childrenTruncated) {
    budget.warn(
      `Some parents had more than ${state.options.maxChildrenPerNode} direct children. Extra siblings were omitted from the hierarchy.`
    )
  }
}

/** Walks one screen worth of roots; produces ScreenRoot records and feeds the state. */
export async function collectScreen(
  state: CollectorState,
  input: ScreenInput,
  progress: WalkProgress
): Promise<void> {
  const primary = input.roots[0]
  if (!primary) return
  const rootId = ensureStableId(primary)
  const width = 'width' in primary ? primary.width : 0
  const height = 'height' in primary ? primary.height : 0
  state.screens.push({
    stableId: rootId,
    figmaId: primary.id,
    name: primary.name,
    pageName: input.pageName ?? figma.currentPage.name,
    width,
    height,
    device: deviceClassFromWidth(width),
    rootNodeStableId: rootId
  })
  for (const r of input.roots) {
    const cont = await walkNode(state, r, 0, null, progress)
    if (!cont) break
  }
}

/** Walks a node tree purely for token observation, without recording per-node detail. */
export async function collectTokensOnly(
  state: CollectorState,
  root: SceneNode,
  progress: WalkProgress
): Promise<boolean> {
  const saved = state.options.recordNodes
  state.options = { ...state.options, recordNodes: false }
  const cont = await walkNode(state, root, 0, null, progress)
  state.options = { ...state.options, recordNodes: saved }
  return cont
}

async function walkNode(
  state: CollectorState,
  node: SceneNode,
  depth: number,
  parentRecord: ScreenNodeRecord | null,
  progress: WalkProgress
): Promise<boolean> {
  if (depth > state.options.maxDepth) return true

  state.nodesVisited += 1
  const cap = state.options.maxNodes
  if (state.nodesVisited > cap) {
    if (!state.walkTruncated) {
      state.walkTruncated = true
      progress.budget.warn(
        `Node limit reached (${cap.toLocaleString()}). Use a smaller frame or narrow the selection.`
      )
    }
    return !progress.budget.shouldAbort()
  }

  const tickEvery = state.options.yieldEveryNodes
  if (tickEvery > 0 && (state.nodesVisited === 1 || state.nodesVisited % tickEvery === 0)) {
    progress.onTick(state.nodesVisited, cap)
    if (!(await maybeYield(progress.budget))) return false
  }

  if (!nodeIsVisible(node)) return true

  const record = state.options.recordNodes ? createRecord(node, depth) : null

  /* Paints (fills) */
  collectFills(state, node, record)
  /* Strokes */
  collectStrokes(state, node, record)
  /* Effects */
  collectEffects(state, node, record)
  /* Layout + spacing */
  collectLayout(state, node, record)
  /* Text */
  collectText(state, node, record)
  /* Instances */
  collectInstance(state, node, record)
  /* Annotations placeholder (resolved later) */
  if (state.options.recordNodes) collectAnnotations(state, node, record)

  if (record) {
    state.nodes.set(record.stableId, record)
    if (parentRecord) parentRecord.children.push(record.stableId)
  }

  /* Recurse */
  if ('children' in node) {
    const children = (node as ChildrenMixin).children
    if (children.length > state.options.maxChildrenPerNode) {
      state.childrenTruncated = true
    }
    const slice = children.slice(0, state.options.maxChildrenPerNode)
    for (const c of slice) {
      const cont = await walkNode(state, c as SceneNode, depth + 1, record, progress)
      if (!cont) return false
    }
  }

  return true
}

function nodeIsVisible(node: SceneNode): boolean {
  if ('visible' in node && node.visible === false) return false
  if ('opacity' in node && typeof node.opacity === 'number' && node.opacity <= 0.01) return false
  return true
}

function createRecord(node: SceneNode, depth: number): ScreenNodeRecord {
  const stableId = walkStableId(node)
  const width = 'width' in node ? node.width : 0
  const height = 'height' in node ? node.height : 0
  const layoutMode =
    'layoutMode' in node && (node as FrameNode).layoutMode
      ? ((node as FrameNode).layoutMode as 'HORIZONTAL' | 'VERTICAL' | 'NONE')
      : 'NONE'

  const sizing =
    'layoutSizingHorizontal' in node && 'layoutSizingVertical' in node
      ? {
          horizontal: (node as FrameNode).layoutSizingHorizontal as 'FIXED' | 'HUG' | 'FILL',
          vertical: (node as FrameNode).layoutSizingVertical as 'FIXED' | 'HUG' | 'FILL'
        }
      : null

  return {
    stableId,
    figmaId: node.id,
    name: node.name,
    type: node.type,
    depth,
    pattern: 'section',
    layout: layoutMode,
    sizing,
    width: round(width, 2),
    height: round(height, 2),
    children: []
  }
}

function collectFills(state: CollectorState, node: SceneNode, record: ScreenNodeRecord | null): void {
  if (!('fills' in node)) return
  const fills = (node as MinimalFillsMixin).fills
  if (fills === figma.mixed || !Array.isArray(fills)) return
  for (const p of fills) {
    if (p.visible === false) continue
    if (p.type === 'SOLID') {
      const a = typeof p.opacity === 'number' ? p.opacity : 1
      const rgb = { r: p.color.r, g: p.color.g, b: p.color.b, a }
      const boundName = p.boundVariables?.color?.id ? null : null
      if (p.boundVariables?.color?.id) state.pendingResolves.variableIds.add(p.boundVariables.color.id)
      const tokenName = registerColor(state, rgb, boundName, p.boundVariables?.color?.id ?? null)
      if (record) {
        if (node.type === 'TEXT') record.textColor = tokenName
        else if (!record.backgroundColor) record.backgroundColor = tokenName
      }
    }
  }
  if ('fillStyleId' in node) {
    const id = (node as MinimalFillsMixin).fillStyleId
    if (typeof id === 'string' && id) state.pendingResolves.styleIds.add(id)
  }
}

function collectStrokes(state: CollectorState, node: SceneNode, record: ScreenNodeRecord | null): void {
  if (!('strokes' in node)) return
  const g = node as GeometryMixin
  if (!Array.isArray(g.strokes) || g.strokes.length === 0) return
  for (const p of g.strokes) {
    if (p.visible === false) continue
    if (p.type === 'SOLID') {
      const a = typeof p.opacity === 'number' ? p.opacity : 1
      const rgb = { r: p.color.r, g: p.color.g, b: p.color.b, a }
      if (p.boundVariables?.color?.id) state.pendingResolves.variableIds.add(p.boundVariables.color.id)
      const tokenName = registerColor(state, rgb, null, p.boundVariables?.color?.id ?? null)
      if (record) record.borderColor = tokenName
    }
  }
  if (record && 'strokeWeight' in node) {
    const w = (node as GeometryMixin).strokeWeight
    if (typeof w === 'number') record.borderWidth = round(w, 2)
  }
  if ('strokeStyleId' in node) {
    const id = (node as MinimalStrokesMixin).strokeStyleId
    if (typeof id === 'string' && id) state.pendingResolves.styleIds.add(id)
  }
}

function collectEffects(state: CollectorState, node: SceneNode, record: ScreenNodeRecord | null): void {
  if (!('effects' in node)) return
  const effects = (node as BlendMixin).effects
  if (!Array.isArray(effects) || effects.length === 0) return
  for (const e of effects) {
    if (e.visible === false) continue
    if (e.type === 'DROP_SHADOW' || e.type === 'INNER_SHADOW') {
      const css = shadowCss(e)
      const key = css
      const existing = state.shadowMap.get(key)
      if (existing) {
        existing.uses += 1
        if (record && !record.shadow) record.shadow = existing.name
      } else {
        const name = `shadow-${state.shadowMap.size + 1}`
        state.shadowMap.set(key, { name, css, uses: 1 })
        if (record && !record.shadow) record.shadow = name
      }
    }
  }
  if ('effectStyleId' in node) {
    const id = (node as BlendMixin).effectStyleId
    if (typeof id === 'string' && id) state.pendingResolves.styleIds.add(id)
  }
}

function shadowCss(e: DropShadowEffect | InnerShadowEffect): string {
  const x = round(e.offset?.x ?? 0, 2)
  const y = round(e.offset?.y ?? 0, 2)
  const r = round(e.radius ?? 0, 2)
  const s = round(e.spread ?? 0, 2)
  const col = e.color
  const a = round(col?.a ?? 1, 3)
  const rgb = `rgba(${Math.round((col?.r ?? 0) * 255)}, ${Math.round((col?.g ?? 0) * 255)}, ${Math.round((col?.b ?? 0) * 255)}, ${a})`
  const inset = e.type === 'INNER_SHADOW' ? 'inset ' : ''
  return `${inset}${x}px ${y}px ${r}px ${s}px ${rgb}`
}

function collectLayout(state: CollectorState, node: SceneNode, record: ScreenNodeRecord | null): void {
  if (!('layoutMode' in node)) return
  const f = node as FrameNode
  if (f.layoutMode === 'HORIZONTAL' || f.layoutMode === 'VERTICAL') {
    const top = roundOr0(f.paddingTop)
    const right = roundOr0(f.paddingRight)
    const bottom = roundOr0(f.paddingBottom)
    const left = roundOr0(f.paddingLeft)
    const gap = roundOr0(typeof f.itemSpacing === 'number' ? f.itemSpacing : 0)
    if (record) {
      record.paddingTop = top
      record.paddingRight = right
      record.paddingBottom = bottom
      record.paddingLeft = left
      record.gap = gap
    }
    addScalar(state.spacingMap, top, null)
    addScalar(state.spacingMap, right, null)
    addScalar(state.spacingMap, bottom, null)
    addScalar(state.spacingMap, left, null)
    addScalar(state.spacingMap, gap, null)
  }
  if ('cornerRadius' in node) {
    const cr = (node as FrameNode).cornerRadius
    if (typeof cr === 'number' && cr > 0) {
      const v = round(cr, 2)
      addScalar(state.roundedMap, v, null)
      if (record) {
        record.rounded = labelForRound(v)
      }
    }
  }
  /* Bound variables on layout fields. */
  if ('boundVariables' in node) {
    const bv = (node as SceneNodeMixin).boundVariables
    if (bv && typeof bv === 'object') {
      for (const value of Object.values(bv)) {
        if (!value) continue
        if (Array.isArray(value)) {
          for (const a of value) {
            if (a && (a as VariableAlias).type === 'VARIABLE_ALIAS') state.pendingResolves.variableIds.add((a as VariableAlias).id)
          }
        } else if ((value as VariableAlias).type === 'VARIABLE_ALIAS') {
          state.pendingResolves.variableIds.add((value as VariableAlias).id)
        }
      }
    }
  }
}

/** Returns a stable label for a rounded value (matches what nameRounded will assign). */
function labelForRound(value: number): string {
  if (value >= 9999) return '{rounded.full}'
  return `{rounded.${roundLabel(value)}}`
}

function roundLabel(value: number): string {
  if (value <= 2) return 'none'
  if (value <= 4) return 'sm'
  if (value <= 8) return 'md'
  if (value <= 16) return 'lg'
  if (value <= 24) return 'xl'
  return '2xl'
}

function collectText(state: CollectorState, node: SceneNode, record: ScreenNodeRecord | null): void {
  if (node.type !== 'TEXT') return
  const t = node as TextNode
  const fontName = t.fontName
  if (fontName === figma.mixed) return
  const fontSize = t.fontSize === figma.mixed ? 16 : (t.fontSize as number)
  const fontWeight = t.fontWeight === figma.mixed ? 400 : (t.fontWeight as number)
  const lineHeight = t.lineHeight === figma.mixed ? { unit: 'AUTO' as const, value: null } : normaliseLineHeight(t.lineHeight)
  const letterSpacing = t.letterSpacing === figma.mixed ? null : normaliseLetterSpacing(t.letterSpacing)
  const textCase = t.textCase === figma.mixed ? null : (t.textCase as TypographyObservation['textCase'])
  const textDecoration = t.textDecoration === figma.mixed ? null : (t.textDecoration as TypographyObservation['textDecoration'])

  const key = `${fontName.family}|${fontName.style}|${fontSize}|${fontWeight}|${lineHeightKey(lineHeight)}|${letterSpacingKey(letterSpacing)}`
  const existing = state.typographyMap.get(key)
  if (existing) {
    existing.uses += 1
  } else {
    state.typographyMap.set(key, {
      fontFamily: fontName.family,
      fontStyle: fontName.style,
      fontWeight,
      fontSize: round(fontSize, 2),
      lineHeight,
      letterSpacing,
      textCase,
      textDecoration,
      originalName: null,
      uses: 1
    })
  }
  if (record) {
    record.typography = typographyLabel(key)
    record.text = (t.characters ?? '').slice(0, state.options.maxTextLength)
  }
  if (t.textStyleId && typeof t.textStyleId === 'string') state.pendingResolves.styleIds.add(t.textStyleId)
}

function normaliseLineHeight(lh: LineHeight): TypographyObservation['lineHeight'] {
  if (lh.unit === 'AUTO') return { unit: 'AUTO', value: null }
  return { unit: lh.unit, value: lh.value }
}

function normaliseLetterSpacing(ls: LetterSpacing): TypographyObservation['letterSpacing'] {
  return { unit: ls.unit, value: ls.value }
}

function lineHeightKey(lh: TypographyObservation['lineHeight']): string {
  return `${lh.unit}:${lh.value ?? 'a'}`
}
function letterSpacingKey(ls: TypographyObservation['letterSpacing']): string {
  if (!ls) return 'none'
  return `${ls.unit}:${ls.value}`
}

/** Placeholder label that the serializer rewrites once tokens are named. */
function typographyLabel(key: string): string {
  return `{typography:${hashKey(key)}}`
}

function hashKey(s: string): string {
  let h = 0
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0
  return Math.abs(h).toString(36).slice(0, 8)
}

function collectInstance(state: CollectorState, node: SceneNode, record: ScreenNodeRecord | null): void {
  if (node.type !== 'INSTANCE') return
  const inst = node as InstanceNode
  /* Skip componentProperties here; it is slow on large files. Variants resolve in resolve.ts. */
  const variantProps: Array<{ name: string; value: string }> = []
  const name = inst.name
  const existing = state.instances.get(name)
  if (existing) {
    existing.uses += 1
  } else {
    state.instances.set(name, { name, uses: 1, variantProps, sampleInstance: inst })
  }
  if (record) {
    record.instanceOf = `{components.${name}}`
    if (variantProps.length > 0) record.variantProps = variantProps
  }
}

function collectAnnotations(state: CollectorState, node: SceneNode, record: ScreenNodeRecord | null): void {
  if (!record) return
  if (!('annotations' in node)) return
  const anns = (node as SceneNode & { annotations?: ReadonlyArray<Annotation> }).annotations
  if (!anns || anns.length === 0) return
  const first = anns[0]
  if (!first) return
  const text = first.label ?? first.labelMarkdown ?? ''
  if (text) record.annotation = text.slice(0, 240)
}

function registerColor(
  state: CollectorState,
  rgb: { r: number; g: number; b: number; a: number },
  originalName: string | null,
  boundVarId: string | null
): TokenName {
  const obs = colorObservationFromRgb(rgb, originalName)
  const key = boundVarId ? `var:${boundVarId}` : obs.value
  const existing = state.colorMap.get(key)
  if (existing) {
    existing.uses += 1
    return placeholderColor(key)
  }
  state.colorMap.set(key, obs)
  return placeholderColor(key)
}

function placeholderColor(key: string): string {
  return `{colors:${hashKey(key)}}`
}

function roundOr0(n: number | undefined): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return 0
  return round(n, 2)
}

function addScalar(map: Map<number, ScalarObservation>, value: number, originalName: string | null): void {
  if (!Number.isFinite(value) || value <= 0) return
  const k = round(value, 2)
  const existing = map.get(k)
  if (existing) {
    existing.uses += 1
    if (!existing.originalName && originalName) existing.originalName = originalName
  } else {
    map.set(k, { value: k, originalName, uses: 1 })
  }
}

/**
 * Materialise the model: assigns deterministic token names, rewrites placeholder
 * references inside node records. After this, the
 * `DesignMdModel` is ready for the serializers.
 */
export function finalize(
  state: CollectorState,
  meta: {
    fileName: string
    pageName: string | null
    generatedAt: string
    thumbnailDataUri: string | null
    /** When true (default), merge colors that share the same hex into one token. */
    dedupeColors?: boolean
  }
): DesignMdModel {
  const dedupeColors = meta.dedupeColors !== false
  const colorEntries = Array.from(state.colorMap.entries()).map(([k, v]) => ({ ...v, _key: k }))
  const colorObservations = dedupeColors
    ? mergeColorObservationsByHex(colorEntries)
    : colorEntries.map(({ _key, ...o }) => o)
  const colors = nameColors(colorObservations)

  const colorKeyToName = new Map<string, string>()
  if (dedupeColors) {
    const hexToName = new Map(colors.map((c) => [normalizeHex(c.value), c.name]))
    for (const entry of colorEntries) {
      const name = hexToName.get(normalizeHex(entry.value))
      if (name) colorKeyToName.set(hashKey(entry._key), name)
    }
  } else {
    colorEntries.forEach((o, i) => {
      colorKeyToName.set(hashKey(o._key), colors[i]?.name ?? `color-${i + 1}`)
    })
  }

  const typeObs = Array.from(state.typographyMap.entries()).map(([k, v]) => ({ ...v, _key: k }))
  const typography = nameTypography(typeObs.map(({ _key, ...o }) => o))
  const typeKeyToName = new Map<string, string>()
  typeObs.forEach((o, i) => {
    const hashOnly = hashKey(o._key)
    typeKeyToName.set(hashOnly, typography[i]?.name ?? `text-${i + 1}`)
  })

  const spacing = nameSpacing(Array.from(state.spacingMap.values()))
  const spacingValueToName = new Map<number, string>()
  for (const s of spacing) spacingValueToName.set(s.value, s.name)

  const rounded = nameRounded(Array.from(state.roundedMap.values()))
  const roundedValueToName = new Map<number, string>()
  for (const r of rounded) roundedValueToName.set(r.value, r.name)

  /* Rewrite placeholders inside ScreenNodeRecord text. */
  const nodeIter: ScreenNodeRecord[] = Array.from(state.nodes.values())
  for (const node of nodeIter) {
    if (node.backgroundColor) node.backgroundColor = resolveColorToken(node.backgroundColor, colorKeyToName)
    if (node.textColor) node.textColor = resolveColorToken(node.textColor, colorKeyToName)
    if (node.borderColor) node.borderColor = resolveColorToken(node.borderColor, colorKeyToName)
    if (node.typography) node.typography = resolveTypographyToken(node.typography, typeKeyToName)
    if (node.rounded) node.rounded = resolveRoundedToken(node.rounded, roundedValueToName)
  }

  /* Run pattern detection across recorded nodes. */
  applyPatternDetection(state)

  /* Components list, sorted by usage descending. */
  const components = Array.from(state.instances.values())
    .sort((a, b) => b.uses - a.uses)
    .map((c) => ({
      name: c.name,
      description: null,
      documentationLinks: [],
      uses: c.uses,
      variantAxes: variantAxesFrom(c.variantProps),
      props: {},
      isIcon: /^icons?\//i.test(c.name),
      iconName: iconNameFrom(c.name)
    }))

  const shadows = Array.from(state.shadowMap.values())
    .sort((a, b) => b.uses - a.uses)
    .map((s) => ({
      name: s.name,
      css: s.css,
      uses: s.uses
    }))

  return {
    fileName: meta.fileName,
    pageName: meta.pageName,
    generatedAt: meta.generatedAt,
    thumbnailDataUri: meta.thumbnailDataUri,
    colors,
    typography,
    spacing,
    rounded,
    shadows,
    components,
    figmaCatalog: null,
    screens: state.screens,
    nodes: state.nodes
  }
}

function resolveColorToken(token: string, lookup: Map<string, string>): string {
  if (!token.startsWith('{colors:')) return token
  const k = token.replace('{colors:', '').replace('}', '')
  const name = lookup.get(k)
  return name ?? token
}

function resolveTypographyToken(token: string, lookup: Map<string, string>): string {
  if (!token.startsWith('{typography:')) return token
  const k = token.replace('{typography:', '').replace('}', '')
  const name = lookup.get(k)
  return name ?? token
}

function resolveRoundedToken(token: string, lookup: Map<number, string>): string {
  /* The collector emitted `{rounded.<bucket>}` already; only re-key if a precise value matches. */
  if (token.startsWith('{rounded.')) return token
  const num = Number(token)
  if (!Number.isFinite(num)) return token
  const name = lookup.get(num)
  return name ? `{rounded.${name}}` : token
}

function variantAxesFrom(props: Array<{ name: string; value: string }>): Array<{ name: string; values: string[] }> {
  if (!props || props.length === 0) return []
  const axes = new Map<string, Set<string>>()
  for (const p of props) {
    const set = axes.get(p.name) ?? new Set<string>()
    set.add(p.value)
    axes.set(p.name, set)
  }
  return Array.from(axes.entries()).map(([name, values]) => ({ name, values: Array.from(values) }))
}

function iconNameFrom(name: string): string | null {
  const m = name.match(/^icons?\/(.+)/i)
  if (!m) return null
  return m[1].split('/').join('-')
}

/* ---- Pattern detection ---- */

function applyPatternDetection(state: CollectorState): void {
  const all: ScreenNodeRecord[] = Array.from(state.nodes.values())
  for (const node of all) {
    node.pattern = computePattern(node, state)
  }
}

function computePattern(node: ScreenNodeRecord, state: CollectorState): IntentPattern {
  const childRecords = node.children.map((id) => state.nodes.get(id)).filter((c): c is ScreenNodeRecord => !!c)
  const childTypes = childRecords.map((c) => c.type)
  const childInstanceNames = childRecords.filter((c) => c.type === 'INSTANCE').map((c) => c.name)
  const inputLikeChildren = childRecords.filter((c) => /input|field|textarea/i.test(c.name) || c.type === 'TEXT').length
  return detectPattern({
    name: node.name,
    type: node.type,
    width: node.width,
    height: node.height,
    layoutMode: node.layout,
    childCount: childRecords.length,
    childTypes,
    childInstanceNames,
    hasShadow: !!node.shadow,
    hasFill: !!node.backgroundColor,
    hasRadius: !!node.rounded,
    hasStroke: !!node.borderColor,
    parentLayout: 'NONE',
    hasText: childRecords.some((c) => c.type === 'TEXT'),
    inputLikeChildren
  })
}

/** Used by the resolver to splice in main-component descriptions + docs. */
export function applyResolvedComponents(
  model: DesignMdModel,
  resolved: Map<
    string,
    {
      description: string | null
      documentationLinks: string[]
      variantAxes?: Array<{ name: string; values: string[] }>
      props?: import('../../shared/designMd').ComponentTokenProps
    }
  >
): void {
  for (const c of model.components) {
    const r = resolved.get(c.name)
    if (!r) continue
    c.description = r.description
    c.documentationLinks = r.documentationLinks
    if (r.variantAxes && r.variantAxes.length > 0) c.variantAxes = r.variantAxes
    if (r.props && Object.keys(r.props).length > 0) c.props = r.props
  }
}

export function applyResolvedColorNames(model: DesignMdModel, byHex: Map<string, string>): ColorToken[] {
  /* Reserved for future override mapping (e.g. team-wide canonical palette). */
  const out = model.colors.map((c) => ({ ...c }))
  for (const c of out) {
    const override = byHex.get(c.value.toUpperCase())
    if (override) c.name = override
  }
  return out
}
