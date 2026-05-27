export const ALLOWED_SELECTION_TYPES = new Set<string>([
  'FRAME',
  'COMPONENT',
  'COMPONENT_SET',
  'INSTANCE',
  'SECTION'
])

export function getValidSelection(): SceneNode[] {
  const out: SceneNode[] = []
  for (const n of figma.currentPage.selection) {
    if (ALLOWED_SELECTION_TYPES.has(n.type)) out.push(n)
  }
  return out
}

export function getTopLevelPageRoots(): SceneNode[] {
  const out: SceneNode[] = []
  for (const n of figma.currentPage.children) {
    if (ALLOWED_SELECTION_TYPES.has(n.type)) out.push(n)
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
