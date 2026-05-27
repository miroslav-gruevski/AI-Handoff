import type { SpecImageFile } from './specImages'

/** Scope of a generation run: a single screen (selection) or the entire document. */
export type SpecMode = 'screen' | 'design-system'

export type { SpecImageFile, VisualMapRow } from './specImages'

export type SpecNodeMeta = {
  name: string
  type: string
  stableId: string
  figmaId: string
}

export type TokenCounts = {
  colors: number
  typography: number
  spacing: number
  rounded: number
  components: number
}

export type GenerateSpecOptions = {
  mode: SpecMode
  /** Inline a small reference thumbnail in the md (screen mode only, default ON). */
  includeThumbnail: boolean
  /** Merge colors that share the same hex into one token (default ON). */
  dedupeColors: boolean
  /** Export top-level block previews for the visual pack (screen mode, default ON). */
  includeSectionSnapshots: boolean
}

export type SpecPayload = {
  /** The one and only output: a self-contained DESIGN.md (document) or SCREEN.md (screen). */
  markdown: string
  /** Suggested filename when saving the md (e.g. SCREEN.md, reports-page.md, DESIGN.md). */
  suggestedFilename: string
  /** Raster assets for ZIP download (hero + sections). */
  images: SpecImageFile[]
  meta: {
    mode: SpecMode
    fileName: string
    pageName: string | null
    generatedAt: string
    nodes: SpecNodeMeta[]
    elapsedMs: number
    warnings: string[]
    tokenCounts: TokenCounts
    thumbnailIncluded: boolean
    sectionSnapshotCount: number
    isLargeLayout: boolean
    annotationsCount: number
    /** True when raster assets were removed before postMessage (size limit). */
    imagesStrippedForTransport?: boolean
  }
}
