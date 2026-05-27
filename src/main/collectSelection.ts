export const HANDOFF_ROOT_TYPES = new Set<string>([
  'FRAME',
  'COMPONENT',
  'COMPONENT_SET',
  'INSTANCE',
  'SECTION',
  'GROUP'
])

/** Nearest ancestor (or self) that can act as a screen handoff root. */
export function resolveHandoffRoot(node: SceneNode): SceneNode | null {
  let current: BaseNode | null = node
  while (current && current.type !== 'PAGE' && current.type !== 'DOCUMENT') {
    if (HANDOFF_ROOT_TYPES.has(current.type)) return current as SceneNode
    current = current.parent
  }
  return null
}

export function getValidSelection(): SceneNode[] {
  const roots: SceneNode[] = []
  const seen = new Set<string>()
  for (const n of figma.currentPage.selection) {
    const root = resolveHandoffRoot(n)
    if (!root || seen.has(root.id)) continue
    seen.add(root.id)
    roots.push(root)
  }
  return roots
}

export function getTopLevelPageRoots(): SceneNode[] {
  const out: SceneNode[] = []
  for (const n of figma.currentPage.children) {
    if (HANDOFF_ROOT_TYPES.has(n.type)) out.push(n as SceneNode)
  }
  return out
}

export function selectionSummary(nodes: readonly SceneNode[]): string {
  if (nodes.length === 0) return ''
  if (nodes.length === 1) return nodes[0]!.name
  const names = nodes.map((n) => n.name)
  if (nodes.length === 2) return `${names[0]}, ${names[1]}`
  return `${names[0]} +${nodes.length - 1} more`
}
