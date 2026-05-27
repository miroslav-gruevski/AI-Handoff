/**
 * Async resolution pass. After `collect.finalize`, this enriches the model with details
 * that need `getMainComponentAsync` calls (component description, doc links, variant
 * axes derived from the parent COMPONENT_SET). Bounded concurrency, cancel-aware.
 */

import { asyncBatch } from '../asyncBatch'
import type { Budget } from '../limits'

import type { DesignMdModel } from '../../shared/designMd'

import { applyResolvedComponents, type InstanceObservation } from './collect'
import { synthesizeComponentProps } from './componentProps'

export type ResolveOptions = {
  budget: Budget
  concurrency: number
  /** Cap async getMainComponentAsync calls (sorted by usage, highest first). */
  maxInstances?: number
}

export async function resolveComponents(
  model: DesignMdModel,
  observations: Map<string, InstanceObservation>,
  options: ResolveOptions
): Promise<void> {
  let targets: InstanceObservation[] = Array.from(observations.values()).sort((a, b) => b.uses - a.uses)
  const cap = options.maxInstances ?? targets.length
  if (targets.length > cap) {
    options.budget.warn(`Component details resolved for the top ${cap} only.`)
    targets = targets.slice(0, cap)
  }
  if (targets.length === 0) return

  const resolved = new Map<
    string,
    {
      description: string | null
      documentationLinks: string[]
      variantAxes?: Array<{ name: string; values: string[] }>
      props?: import('../../shared/designMd').ComponentTokenProps
    }
  >()

  await asyncBatch(
    targets,
    async (target) => {
      if (options.budget.shouldAbort()) return null
      try {
        const main = await target.sampleInstance.getMainComponentAsync()
        if (!main) return null
        const description = typeof main.description === 'string' && main.description ? main.description : null
        const documentationLinks =
          Array.isArray(main.documentationLinks)
            ? main.documentationLinks
                .map((d: { uri?: string }) => (typeof d.uri === 'string' ? d.uri : null))
                .filter((u): u is string => typeof u === 'string')
            : []
        let variantAxes: Array<{ name: string; values: string[] }> | undefined
        const parent = main.parent
        if (parent && parent.type === 'COMPONENT_SET') {
          variantAxes = variantAxesFromComponentSet(parent as ComponentSetNode)
        }
        const styleRoot: SceneNode = main.type === 'COMPONENT' ? main : target.sampleInstance
        const props = synthesizeComponentProps(styleRoot, model)
        resolved.set(target.name, { description, documentationLinks, variantAxes, props })
      } catch {
        /* swallow */
      }
      return null
    },
    { concurrency: options.concurrency, budget: options.budget }
  )

  applyResolvedComponents(model, resolved)
}

function variantAxesFromComponentSet(set: ComponentSetNode): Array<{ name: string; values: string[] }> {
  const axes = new Map<string, Set<string>>()
  for (const child of set.children) {
    if (child.type !== 'COMPONENT') continue
    const name = child.name
    for (const pair of name.split(',')) {
      const [k, v] = pair.split('=').map((s) => s.trim())
      if (!k || !v) continue
      const set = axes.get(k) ?? new Set<string>()
      set.add(v)
      axes.set(k, set)
    }
  }
  return Array.from(axes.entries()).map(([name, values]) => ({ name, values: Array.from(values) }))
}
