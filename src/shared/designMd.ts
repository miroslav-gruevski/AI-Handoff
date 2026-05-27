/**
 * Shared shape of the design-token model collected by the walker and consumed by the
 * serializers. Lives in `shared/` so both main and UI threads can type against it.
 */

export type RGB = { r: number; g: number; b: number; a: number }

/** Logical token name like `primary`, `surface`, `headline-lg`. Kebab-case, no spaces. */
export type TokenName = string

export type ColorToken = {
  name: TokenName
  /** Resolved color in #RRGGBBAA form when alpha < 1, else #RRGGBB. */
  value: string
  /** Original bound-variable path if the source used one (e.g. `color/text/primary`). */
  originalName: string | null
  /** Usage count across the walked subtree. Drives semantic naming + sort order. */
  uses: number
}

export type TypographyToken = {
  name: TokenName
  fontFamily: string
  fontStyle: string
  fontWeight: number
  fontSize: number
  lineHeight: { unit: 'PIXELS' | 'PERCENT' | 'AUTO'; value: number | null }
  letterSpacing: { unit: 'PIXELS' | 'PERCENT'; value: number } | null
  textCase: 'ORIGINAL' | 'UPPER' | 'LOWER' | 'TITLE' | 'SMALL_CAPS' | 'SMALL_CAPS_FORCED' | null
  textDecoration: 'NONE' | 'UNDERLINE' | 'STRIKETHROUGH' | null
  originalName: string | null
  uses: number
}

export type SpacingToken = { name: TokenName; value: number; uses: number }
export type RoundedToken = { name: TokenName; value: number; uses: number }

export type ShadowEffect = {
  name: TokenName
  /** Pretty CSS-ish string, e.g. `0 4px 16px rgba(0,0,0,0.08)`. */
  css: string
  uses: number
}

export type ComponentTokenProps = {
  backgroundColor?: TokenName | string
  textColor?: TokenName | string
  typography?: TokenName
  rounded?: TokenName
  padding?: string
  height?: string
  width?: string
}

export type ComponentToken = {
  name: TokenName
  description: string | null
  documentationLinks: string[]
  uses: number
  /** Variant axes available on the source COMPONENT_SET (if any). */
  variantAxes: Array<{ name: string; values: string[] }>
  /** Synthesised token props from the dominant instance, for the DESIGN.md `components:` block. */
  props: ComponentTokenProps
  /** Whether this is recognised as an icon (instance name matches `icon/*`). */
  isIcon: boolean
  /** Short icon name when `isIcon` (e.g. `chevron-right`). */
  iconName: string | null
}

export type DeviceClass = 'mobile' | 'tablet' | 'desktop' | 'unknown'

/** Per-node observation captured while walking a screen subtree. */
export type ScreenNodeRecord = {
  /** Stable id (sticky across runs). */
  stableId: string
  /** Live Figma node id (volatile, debugging only). */
  figmaId: string
  name: string
  type: string
  depth: number
  /** Heuristic pattern label: header, card, list, etc. */
  pattern: string
  /** Auto-layout direction if any. */
  layout: 'NONE' | 'HORIZONTAL' | 'VERTICAL'
  /** Resolved sizing for layout containers. */
  sizing: { horizontal: 'FIXED' | 'HUG' | 'FILL'; vertical: 'FIXED' | 'HUG' | 'FILL' } | null
  /** Spacing values relevant to layout. */
  paddingTop?: number
  paddingRight?: number
  paddingBottom?: number
  paddingLeft?: number
  gap?: number
  /** Render size in px. */
  width: number
  height: number
  /** Token references this node uses. */
  backgroundColor?: TokenName
  textColor?: TokenName
  borderColor?: TokenName
  borderWidth?: number
  typography?: TokenName
  rounded?: TokenName
  shadow?: TokenName
  /** Raw text content for TEXT nodes (truncated to 200 chars). */
  text?: string
  /** When this node is an instance, the resolved component name. */
  instanceOf?: TokenName
  /** Variant key=value pairs on the instance, if any. */
  variantProps?: Array<{ name: string; value: string }>
  /** Optional inline note from a designer annotation. */
  annotation?: string
  /** Direct children stable ids (for tree rendering). */
  children: string[]
}

export type ScreenRoot = {
  stableId: string
  figmaId: string
  name: string
  pageName: string
  width: number
  height: number
  device: DeviceClass
  rootNodeStableId: string
}

/** Variable or style entry from the Figma file library (not inferred from the walk). */
export type FigmaFileVariable = {
  collection: string
  name: string
  type: string
  value: string
  scopes: string
}

export type FigmaFileStyle = {
  name: string
  kind: 'PAINT' | 'TEXT' | 'EFFECT' | 'GRID'
  summary: string
}

export type FigmaFileCatalog = {
  variables: FigmaFileVariable[]
  paintStyles: FigmaFileStyle[]
  textStyles: FigmaFileStyle[]
  /** True when rows were capped for file size. */
  truncated: boolean
}

export type DesignMdModel = {
  fileName: string
  pageName: string | null
  generatedAt: string
  /** Source frame thumbnails (screen mode only). */
  thumbnailDataUri: string | null
  colors: ColorToken[]
  typography: TypographyToken[]
  spacing: SpacingToken[]
  rounded: RoundedToken[]
  shadows: ShadowEffect[]
  components: ComponentToken[]
  /** Variables and local styles published in the Figma file (document mode). */
  figmaCatalog: FigmaFileCatalog | null
  /** Per-screen records keyed by stable id (screen mode only). */
  screens: ScreenRoot[]
  nodes: Map<string, ScreenNodeRecord>
}

export type ProgressStage =
  | 'reading-tokens'
  | 'walking-nodes'
  | 'resolving-components'
  | 'rendering-thumbnail'
  | 'exporting-sections'
  | 'building-markdown'
  | 'almost-done'
