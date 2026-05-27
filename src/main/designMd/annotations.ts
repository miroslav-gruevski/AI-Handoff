/**
 * One page-level annotations read in screen mode. Maps Figma annotations onto walked
 * nodes by id. Wrapped in a timeout so Dev Mode API calls cannot hang the run.
 */

import type { DesignMdModel } from '../../shared/designMd'

export async function applyPageAnnotations(
  model: DesignMdModel,
  page: PageNode,
  timeoutMs = 4_000
): Promise<number> {
  try {
    return await withTimeout(readPageAnnotations(model, page), timeoutMs)
  } catch {
    return 0
  }
}

async function readPageAnnotations(model: DesignMdModel, page: PageNode): Promise<number> {
  let total = 0
  const fn = (page as PageNode & {
    getAnnotationsAsync?: () => Promise<ReadonlyArray<{ nodeId: string; label?: string; labelMarkdown?: string }>>
  }).getAnnotationsAsync
  if (typeof fn !== 'function') return 0
  const all = await fn.call(page)
  if (!all || all.length === 0) return 0
  const byId = new Map<string, string>()
  for (const a of all) {
    const text = a.label ?? a.labelMarkdown ?? ''
    if (a.nodeId && text) {
      byId.set(a.nodeId, text.slice(0, 240))
      total += 1
    }
  }
  const nodes = Array.from(model.nodes.values())
  for (const node of nodes) {
    const note = byId.get(node.figmaId)
    if (note && !node.annotation) node.annotation = note
  }
  return total
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms)
    promise
      .then((v) => {
        clearTimeout(timer)
        resolve(v)
      })
      .catch((e) => {
        clearTimeout(timer)
        reject(e)
      })
  })
}
