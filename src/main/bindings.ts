/**
 * Style and variable resolution with per-generation memoisation.
 *
 * Every node in a real design system references styles and variables many times. Resolving
 * each binding to its name independently means O(nodes × refs) async round-trips; with
 * memoisation it's O(unique refs) - typically 50x fewer calls on a substantial page.
 *
 * Variable resolution is mode-aware: `resolveBoundVariable(id, modeId)` returns the value
 * for the given collection mode, following alias chains up to a safe depth.
 */

type VariableInfo = {
  id: string
  name: string
  resolvedType: VariableResolvedDataType
  collectionId: string
  scopes: readonly VariableScope[]
  /** Mode id → resolved primitive value or `{ alias: variableId }`. */
  valuesByMode: Record<string, VariableValue>
}

type StyleInfo = {
  id: string
  name: string
  type: 'PAINT' | 'TEXT' | 'EFFECT' | 'GRID' | 'UNKNOWN'
}

const MAX_ALIAS_DEPTH = 8

export class BindingResolver {
  private variableCache = new Map<string, Promise<VariableInfo | null>>()
  private styleCache = new Map<string, Promise<StyleInfo | null>>()

  async getVariable(id: string): Promise<VariableInfo | null> {
    const cached = this.variableCache.get(id)
    if (cached) return cached
    const p = (async (): Promise<VariableInfo | null> => {
      try {
        const v = await figma.variables.getVariableByIdAsync(id)
        if (!v) return null
        return {
          id: v.id,
          name: v.name,
          resolvedType: v.resolvedType,
          collectionId: v.variableCollectionId,
          scopes: v.scopes,
          valuesByMode: { ...v.valuesByMode }
        }
      } catch {
        return null
      }
    })()
    this.variableCache.set(id, p)
    return p
  }

  async getStyle(id: string): Promise<StyleInfo | null> {
    const cached = this.styleCache.get(id)
    if (cached) return cached
    const p = (async (): Promise<StyleInfo | null> => {
      try {
        const s = await figma.getStyleByIdAsync(id)
        if (!s) return null
        const t =
          s.type === 'PAINT'
            ? 'PAINT'
            : s.type === 'TEXT'
              ? 'TEXT'
              : s.type === 'EFFECT'
                ? 'EFFECT'
                : s.type === 'GRID'
                  ? 'GRID'
                  : 'UNKNOWN'
        return { id: s.id, name: s.name, type: t }
      } catch {
        return null
      }
    })()
    this.styleCache.set(id, p)
    return p
  }

  /** Walk alias chain until a non-alias value (or alias depth cap) is reached. */
  async resolveVariableValue(
    id: string,
    modeId: string | null
  ): Promise<{ value: VariableValue | null; via: string[]; truncated: boolean }> {
    const via: string[] = []
    let currentId: string | null = id
    let depth = 0
    while (currentId && depth < MAX_ALIAS_DEPTH) {
      via.push(currentId)
      const info: VariableInfo | null = await this.getVariable(currentId)
      if (!info) return { value: null, via, truncated: false }
      const useMode: string = modeId && modeId in info.valuesByMode ? modeId : Object.keys(info.valuesByMode)[0] ?? ''
      const raw: VariableValue | undefined = info.valuesByMode[useMode]
      if (raw === undefined) return { value: null, via, truncated: false }
      if (isAlias(raw)) {
        currentId = raw.id
        depth += 1
        continue
      }
      return { value: raw, via, truncated: false }
    }
    return { value: null, via, truncated: true }
  }
}

export function isAlias(v: VariableValue): v is VariableAlias {
  return typeof v === 'object' && v !== null && 'type' in v && (v as { type: unknown }).type === 'VARIABLE_ALIAS'
}

/** Compact human label for a variable reference: `name (TYPE)`. */
export async function variableLabel(resolver: BindingResolver, id: string): Promise<string | null> {
  const info = await resolver.getVariable(id)
  return info ? `${info.name} (${info.resolvedType})` : null
}

/** Compact human label for a style reference: `name (TYPE)`. */
export async function styleLabel(resolver: BindingResolver, id: string): Promise<string | null> {
  const info = await resolver.getStyle(id)
  return info ? `${info.name} (${info.type})` : null
}
