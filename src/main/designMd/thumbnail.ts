/**
 * Hero / overview image for SCREEN.md (capped height for tall frames).
 */

import type { Budget } from '../limits'

import {
  exportNodeImage,
  IMAGE_LIMITS,
  isLargeLayout,
  nodeSize
} from './exportImage'

export async function exportThumbnail(root: SceneNode | PageNode, budget: Budget): Promise<string | null> {
  if (budget.shouldAbort()) return null
  if (root.type === 'PAGE') return null
  if (!('exportAsync' in root)) return null

  const { width, height } = nodeSize(root)
  const maxWidth = Math.min(Math.max(width, 1), IMAGE_LIMITS.heroMaxWidthPx)

  if (isLargeLayout(width, height)) {
    budget.warn('Large screen: overview image is height-capped. Use section previews in the visual pack.')
  }

  const result = await exportNodeImage(root, budget, {
    maxWidthPx: maxWidth,
    maxHeightPx: IMAGE_LIMITS.heroMaxHeightPx,
    maxBytes: IMAGE_LIMITS.heroInlineMaxBytes
  })

  if (!result) {
    budget.warn('Overview image export failed or exceeded size limits.')
    return null
  }

  return result.dataUri
}
