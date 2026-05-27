/**
 * Export PNG/JPEG snapshots for top-level sections of the selected frame.
 */

import type { SpecImageFile } from '../../shared/specImages'
import type { Budget } from '../limits'
import { maybeYield } from '../yielder'

import {
  exportNodeImage,
  IMAGE_LIMITS,
  isLargeLayout,
  nodeSize,
  slugifySectionName
} from './exportImage'

export type SectionExportResult = {
  images: SpecImageFile[]
  largeLayout: boolean
}

function sectionCandidates(root: SceneNode): SceneNode[] {
  if (!('children' in root)) return []
  const out: SceneNode[] = []
  for (const child of root.children) {
    if (!('exportAsync' in child)) continue
    const { width, height } = nodeSize(child as SceneNode)
    if (width < 8 || height < 8) continue
    out.push(child as SceneNode)
  }
  return out
}

export async function exportSectionSnapshots(
  root: SceneNode,
  budget: Budget
): Promise<SectionExportResult> {
  const { width, height } = nodeSize(root)
  const largeLayout = isLargeLayout(width, height)
  const candidates = sectionCandidates(root)
  const images: SpecImageFile[] = []
  let bytesUsed = 0

  const total = Math.min(candidates.length, IMAGE_LIMITS.sectionMaxCount)
  budget.reportProgress('exporting-sections', 0, Math.max(1, total))
  const usedSlugs = new Set<string>()

  for (let i = 0; i < candidates.length && images.length < IMAGE_LIMITS.sectionMaxCount; i++) {
    if (budget.shouldAbort()) break
    if (bytesUsed >= IMAGE_LIMITS.packTotalMaxBytes) {
      budget.warn('Section preview budget reached; remaining blocks skipped.')
      break
    }

    const node = candidates[i]
    budget.reportProgress('exporting-sections', images.length, Math.max(1, total))

    const result = await exportNodeImage(node, budget, {
      maxWidthPx: IMAGE_LIMITS.sectionMaxWidthPx,
      maxHeightPx: IMAGE_LIMITS.sectionMaxHeightPx,
      maxBytes: IMAGE_LIMITS.sectionMaxBytes
    })

    if (!(await maybeYield(budget))) break

    if (!result) continue

    const ext = result.mime === 'image/jpeg' ? 'jpg' : 'png'
    const baseSlug = slugifySectionName(node.name)
    let slug = baseSlug
    let n = 2
    while (usedSlugs.has(slug)) {
      slug = `${baseSlug}-${n}`
      n += 1
    }
    usedSlugs.add(slug)
    const fileName = `section-${slug}.${ext}`
    const b64 = result.dataUri.replace(/^data:image\/[a-z]+;base64,/, '')

    bytesUsed += result.bytes.byteLength
    images.push({
      id: node.id,
      name: node.name,
      slug,
      fileName,
      mime: result.mime,
      base64: b64,
      width: result.width,
      height: result.height,
      y: 'y' in node && typeof node.y === 'number' ? Math.round(node.y) : 0,
      role: 'section'
    })
  }

  budget.reportProgress('exporting-sections', images.length, Math.max(1, total))

  if (largeLayout && images.length === 0) {
    budget.warn('Could not export section previews for this large screen.')
  }

  return { images, largeLayout }
}

export async function exportHeroAsset(
  root: SceneNode,
  budget: Budget
): Promise<SpecImageFile | null> {
  const { width, height } = nodeSize(root)
  const maxWidth = Math.min(Math.max(width, 1), IMAGE_LIMITS.heroMaxWidthPx)
  const result = await exportNodeImage(root, budget, {
    maxWidthPx: maxWidth,
    maxHeightPx: IMAGE_LIMITS.heroMaxHeightPx,
    maxBytes: IMAGE_LIMITS.heroInlineMaxBytes
  })
  if (!result) return null

  const ext = result.mime === 'image/jpeg' ? 'jpg' : 'png'
  const b64 = result.dataUri.replace(/^data:image\/[a-z]+;base64,/, '')
  return {
    id: root.id,
    name: root.name,
    slug: 'hero',
    fileName: `hero.${ext}`,
    mime: result.mime,
    base64: b64,
    width: result.width,
    height: result.height,
    y: 0,
    role: 'hero'
  }
}
