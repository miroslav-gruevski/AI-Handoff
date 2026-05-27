/**
 * Orchestrates a generation run end-to-end.
 */

import { Budget, LIMITS } from './limits'
import { maybeYield } from './yielder'
import { ensureStableId } from './stableIds'
import { utf8ByteLength } from './designMd/format'

import { applyPageAnnotations } from './designMd/annotations'
import {
  applyCollectWarnings,
  collectScreen,
  collectTokensOnly,
  createState,
  finalize,
  SCREEN_COLLECTOR_OPTIONS,
  type WalkProgress
} from './designMd/collect'
import { fillComponentPropsFromInstances } from './designMd/fillComponentProps'
import { resolveComponents } from './designMd/resolve'
import { collectFigmaFileCatalog } from './designMd/figmaFileTokens'
import { serializeDesignMd } from './designMd/serializeDesignMd'
import { serializeScreenMd } from './designMd/serializeScreenMd'
import { isLargeLayout, nodeSize } from './designMd/exportImage'
import { exportHeroAsset, exportSectionSnapshots } from './designMd/snapshots'

import type { GenerateSpecOptions, SpecImageFile, SpecPayload, TokenCounts } from '../shared/specPayload'

const SCREEN_BUDGET_MS = 30_000
const DOCUMENT_BUDGET_MS = 180_000
const SOFT_MD_BYTES = 1024 * 1024
const ASYNC_CONCURRENCY = 6
const SCREEN_RESOLVE_COMPONENT_CAP = 24
const ANNOTATIONS_TIMEOUT_MS = 4_000

export type BuildSpecResult = SpecPayload

function walkProgress(budget: Budget, cap: number): WalkProgress {
  return {
    budget,
    onTick: (visited, nodeCap) => {
      budget.reportProgress('walking-nodes', Math.min(visited, nodeCap), nodeCap)
    }
  }
}

/** Build a spec for a screen-mode run (selection). */
export async function buildScreenSpec(
  roots: SceneNode[],
  options: GenerateSpecOptions,
  budget: Budget
): Promise<BuildSpecResult> {
  if (roots.length === 0) throw new Error('No selection to generate from.')
  const state = createState(SCREEN_COLLECTOR_OPTIONS)
  const progress = walkProgress(budget, state.options.maxNodes)

  budget.reportProgress('walking-nodes', 0, state.options.maxNodes)
  await collectScreen(state, { roots }, progress)
  applyCollectWarnings(state, budget)
  budget.reportProgress('walking-nodes', state.nodesVisited, state.options.maxNodes)

  const generatedAt = new Date().toISOString()

  budget.reportProgress('resolving-components', 0, 1)
  const model = finalize(state, {
    fileName: figma.root.name,
    pageName: figma.currentPage.name,
    generatedAt,
    thumbnailDataUri: null,
    dedupeColors: options.dedupeColors
  })

  const resolveTotal = Math.min(model.components.length, SCREEN_RESOLVE_COMPONENT_CAP)
  budget.reportProgress('resolving-components', 0, Math.max(1, resolveTotal))
  await resolveComponents(model, state.instances, {
    budget,
    concurrency: ASYNC_CONCURRENCY,
    maxInstances: SCREEN_RESOLVE_COMPONENT_CAP
  })
  fillComponentPropsFromInstances(model, state.instances)
  budget.reportProgress('resolving-components', resolveTotal, Math.max(1, resolveTotal))

  const root = roots[0]
  const { width: rootW, height: rootH } = nodeSize(root)
  const largeLayout = isLargeLayout(rootW, rootH)

  const images: SpecImageFile[] = []
  let thumbnailDataUri: string | null = null

  if (options.includeThumbnail || options.includeSectionSnapshots) {
    budget.reportProgress('rendering-thumbnail', 0, 1)
    const hero = await exportHeroAsset(root, budget)
    if (hero) {
      images.push(hero)
      if (options.includeThumbnail) {
        thumbnailDataUri = `data:${hero.mime};base64,${hero.base64}`
        model.thumbnailDataUri = thumbnailDataUri
      }
    } else if (options.includeThumbnail) {
      budget.warn('Overview image export failed or exceeded size limits.')
    }
    budget.reportProgress('rendering-thumbnail', 1, 1)
  }

  if (options.includeSectionSnapshots) {
    const sectionResult = await exportSectionSnapshots(root, budget)
    images.push(...sectionResult.images)
  }

  budget.reportProgress('building-markdown', 0, 1)
  const annotationsCount = await applyPageAnnotations(model, figma.currentPage, ANNOTATIONS_TIMEOUT_MS)
  const markdown = serializeScreenMd(model, {
    warnings: budget.warnings,
    images
  })
  warnIfHuge(markdown, budget)
  budget.reportProgress('building-markdown', 1, 1)

  const sectionSnapshotCount = images.filter((i) => i.role === 'section').length

  return finishPayload({
    markdown,
    mode: 'screen',
    fileName: figma.root.name,
    pageName: figma.currentPage.name,
    suggestedFilename: 'SCREEN.md',
    elapsedMs: budget.elapsedMs(),
    warnings: budget.warnings,
    model,
    images,
    thumbnailIncluded: thumbnailDataUri !== null,
    sectionSnapshotCount,
    isLargeLayout: largeLayout,
    annotationsCount,
    rootSummaries: roots.map((r) => ({
      name: r.name,
      type: r.type,
      stableId: ensureStableId(r),
      figmaId: r.id
    }))
  })
}

/** Load every page in a dynamic-page file before walking children. */
async function loadPagesForDocumentWalk(budget: Budget): Promise<PageNode[]> {
  try {
    await figma.loadAllPagesAsync()
  } catch {
    budget.warn('Could not list every page. Only loaded pages will be scanned.')
  }

  const listed = figma.root.children.filter((c) => c.type === 'PAGE') as PageNode[]
  if (listed.length === 0) throw new Error('No pages in this file.')

  const loaded: PageNode[] = []
  for (let i = 0; i < listed.length; i++) {
    if (budget.shouldAbort()) break
    const page = listed[i]
    budget.reportProgress('reading-tokens', i + 1, listed.length)
    try {
      await page.loadAsync()
      if (!page.isPageDivider) loaded.push(page)
    } catch {
      budget.warn(`Skipped page "${page.name}" (could not load).`)
    }
    if (!(await maybeYield(budget))) break
  }

  if (loaded.length === 0) {
    throw new Error('Could not load any pages in this file. Save the file and try again.')
  }
  return loaded
}

/** Build a DESIGN.md spec covering every page of the file. */
export async function buildDesignSystemSpec(
  budget: Budget,
  options: Pick<GenerateSpecOptions, 'dedupeColors'> = { dedupeColors: true }
): Promise<BuildSpecResult> {
  budget.reportProgress('reading-tokens', 0, 2)
  const figmaCatalog = await collectFigmaFileCatalog(budget)
  budget.reportProgress('reading-tokens', 1, 2)

  const pages = await loadPagesForDocumentWalk(budget)
  budget.reportProgress('reading-tokens', 2, 2)

  const state = createState({
    ...SCREEN_COLLECTOR_OPTIONS,
    recordNodes: false,
    maxDepth: 5,
    maxChildrenPerNode: 20,
    maxNodes: 8_000,
    yieldEveryNodes: 80
  })

  const progress = walkProgress(budget, state.options.maxNodes)

  for (let i = 0; i < pages.length; i++) {
    if (budget.shouldAbort()) {
      budget.warn(`Document walk stopped at page ${i + 1} of ${pages.length} (time limit).`)
      break
    }
    const page = pages[i]
    budget.reportProgress('walking-nodes', i + 1, pages.length)
    for (const child of page.children) {
      const cont = await collectTokensOnly(state, child as SceneNode, progress)
      if (!cont) break
    }
    if (!(await maybeYield(budget))) break
  }
  applyCollectWarnings(state, budget)
  budget.reportProgress('walking-nodes', pages.length, pages.length)

  const generatedAt = new Date().toISOString()
  const model = {
    ...finalize(state, {
      fileName: figma.root.name,
      pageName: null,
      generatedAt,
      thumbnailDataUri: null,
      dedupeColors: options.dedupeColors
    }),
    figmaCatalog
  }

  const resolveTotal = Math.min(model.components.length, 48)
  budget.reportProgress('resolving-components', 0, Math.max(1, resolveTotal))
  await resolveComponents(model, state.instances, {
    budget,
    concurrency: ASYNC_CONCURRENCY,
    maxInstances: 48
  })
  fillComponentPropsFromInstances(model, state.instances)
  budget.reportProgress('resolving-components', resolveTotal, Math.max(1, resolveTotal))

  budget.reportProgress('building-markdown', 1, 1)
  const markdown = serializeDesignMd(model, { warnings: budget.warnings, pagesScanned: pages.length })
  warnIfHuge(markdown, budget)

  return finishPayload({
    markdown,
    mode: 'design-system',
    fileName: figma.root.name,
    pageName: null,
    suggestedFilename: 'DESIGN.md',
    elapsedMs: budget.elapsedMs(),
    warnings: budget.warnings,
    model,
    images: [],
    thumbnailIncluded: false,
    sectionSnapshotCount: 0,
    isLargeLayout: false,
    annotationsCount: 0,
    rootSummaries: pages.map((p: PageNode) => ({
      name: p.name,
      type: 'PAGE' as const,
      stableId: ensureStableId(p),
      figmaId: p.id
    }))
  })
}

function warnIfHuge(markdown: string, budget: Budget): void {
  const bytes = utf8ByteLength(markdown)
  if (bytes > SOFT_MD_BYTES) {
    const kb = Math.round(bytes / 1024)
    budget.warn(`Spec is large (${kb} KB). Try a smaller selection or screen mode.`)
  }
}

type FinishArgs = {
  markdown: string
  mode: 'screen' | 'design-system'
  fileName: string
  pageName: string | null
  suggestedFilename: string
  elapsedMs: number
  warnings: string[]
  thumbnailIncluded: boolean
  sectionSnapshotCount: number
  isLargeLayout: boolean
  annotationsCount: number
  images: SpecImageFile[]
  model: import('../shared/designMd').DesignMdModel
  rootSummaries: Array<{ name: string; type: string; stableId: string; figmaId: string }>
}

function finishPayload(args: FinishArgs): BuildSpecResult {
  const tokenCounts: TokenCounts = {
    colors: args.model.colors.length,
    typography: args.model.typography.length,
    spacing: args.model.spacing.length,
    rounded: args.model.rounded.length,
    components: args.model.components.length
  }
  return {
    markdown: args.markdown,
    suggestedFilename: args.suggestedFilename,
    images: args.images,
    meta: {
      mode: args.mode,
      fileName: args.fileName,
      pageName: args.pageName,
      generatedAt: args.model.generatedAt,
      nodes: args.rootSummaries,
      elapsedMs: args.elapsedMs,
      warnings: args.warnings,
      tokenCounts,
      thumbnailIncluded: args.thumbnailIncluded,
      sectionSnapshotCount: args.sectionSnapshotCount,
      isLargeLayout: args.isLargeLayout,
      annotationsCount: args.annotationsCount
    }
  }
}

export type BudgetSink = (tick: { stage: string; current: number; total: number; elapsedMs: number }) => void

export function makeBudget(mode: 'screen' | 'design-system', sink: BudgetSink): Budget {
  const wallClockMs = mode === 'screen' ? SCREEN_BUDGET_MS : DOCUMENT_BUDGET_MS
  return new Budget(
    {
      ...LIMITS,
      asyncConcurrency: ASYNC_CONCURRENCY,
      wallClockMs,
      wallClockSoftMs: Math.floor(wallClockMs * 0.7),
      markdownSoftMaxBytes: SOFT_MD_BYTES
    },
    (tick) => sink({ stage: tick.stage, current: tick.current, total: tick.total, elapsedMs: tick.elapsedMs })
  )
}
