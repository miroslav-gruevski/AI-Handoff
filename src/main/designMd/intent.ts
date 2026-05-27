/**
 * Heuristic pattern detector. Maps a frame to a semantic label like `header` or `card`
 * based on shape, contents, and auto-layout signals. Pure, no Figma globals beyond
 * reading already-loaded node properties; runs inside the collector walk.
 */

export type IntentPattern =
  | 'header'
  | 'footer'
  | 'nav'
  | 'card'
  | 'list'
  | 'grid'
  | 'form'
  | 'modal'
  | 'button'
  | 'field'
  | 'icon-button'
  | 'avatar'
  | 'badge'
  | 'tab-bar'
  | 'sidebar'
  | 'table'
  | 'section'

type Hints = {
  name: string
  type: string
  width: number
  height: number
  layoutMode: 'NONE' | 'HORIZONTAL' | 'VERTICAL'
  childCount: number
  childTypes: string[]
  childInstanceNames: string[]
  hasShadow: boolean
  hasFill: boolean
  hasRadius: boolean
  hasStroke: boolean
  parentLayout: 'NONE' | 'HORIZONTAL' | 'VERTICAL'
  hasText: boolean
  inputLikeChildren: number
}

const NAME_RULES: Array<{ pattern: IntentPattern; re: RegExp }> = [
  { pattern: 'header', re: /^(header|topbar|app[- ]?bar|masthead)/i },
  { pattern: 'footer', re: /^(footer|bottom[- ]?bar)/i },
  { pattern: 'nav', re: /^(nav|menu|navigation|sidenav)/i },
  { pattern: 'sidebar', re: /^(sidebar|side[- ]?panel|rail|drawer)/i },
  { pattern: 'modal', re: /^(modal|dialog|overlay|sheet|popover)/i },
  { pattern: 'card', re: /^(card|tile)/i },
  { pattern: 'list', re: /^(list|stack)$/i },
  { pattern: 'grid', re: /^(grid)$/i },
  { pattern: 'form', re: /^(form)$/i },
  { pattern: 'button', re: /^(btn|button)/i },
  { pattern: 'field', re: /^(input|field|textarea|textfield)/i },
  { pattern: 'icon-button', re: /^(icon[- ]?button|iconbtn)/i },
  { pattern: 'avatar', re: /^(avatar)/i },
  { pattern: 'badge', re: /^(badge|chip|pill|tag)/i },
  { pattern: 'tab-bar', re: /^(tab[- ]?bar|tabs)/i },
  { pattern: 'table', re: /^(table)/i }
]

function nameRuleHit(name: string): IntentPattern | null {
  for (const r of NAME_RULES) {
    if (r.re.test(name)) return r.pattern
  }
  return null
}

export function detectPattern(h: Hints): IntentPattern {
  const named = nameRuleHit(h.name)
  if (named) return named

  if (h.type === 'INSTANCE') {
    return 'section'
  }

  /* Modal heuristic: oversized frame with shadow + radius. */
  if (h.hasShadow && h.hasRadius && h.width >= 320 && h.width <= 800 && h.height >= 200) {
    return 'modal'
  }

  /* Icon-button heuristic: square, small, single child icon-ish. */
  if (h.width <= 48 && h.height <= 48 && h.childCount <= 1) {
    return 'icon-button'
  }

  /* Button heuristic: short, has fill or radius, has text. */
  if (h.height <= 64 && h.hasText && (h.hasFill || h.hasRadius)) {
    if (h.layoutMode === 'HORIZONTAL') return 'button'
  }

  /* Field heuristic: medium-height with stroke and one text/instance child. */
  if (h.height >= 32 && h.height <= 64 && h.hasStroke && h.inputLikeChildren > 0) {
    return 'field'
  }

  /* Form heuristic: vertical stack containing several inputs/fields. */
  if (h.layoutMode === 'VERTICAL' && h.inputLikeChildren >= 2) return 'form'

  /* Header heuristic: horizontal full-bleed at top with logo+nav-ish children. */
  if (h.layoutMode === 'HORIZONTAL' && h.height <= 96 && h.width >= 360) {
    return 'header'
  }

  /* Footer heuristic: horizontal full-bleed near bottom. */
  if (h.layoutMode === 'HORIZONTAL' && h.height <= 120 && h.width >= 360 && /foot/i.test(h.name)) {
    return 'footer'
  }

  /* Nav heuristic: horizontal/vertical stack of similar instances. */
  if (
    (h.layoutMode === 'HORIZONTAL' || h.layoutMode === 'VERTICAL') &&
    h.childInstanceNames.length >= 3 &&
    sharedPrefix(h.childInstanceNames) !== ''
  ) {
    return 'nav'
  }

  /* Card heuristic: bounded, has shadow or radius + fill. */
  if (h.hasRadius && h.hasFill && h.width <= 720 && h.height <= 600) {
    return 'card'
  }

  /* List heuristic: vertical stack of repeated children. */
  if (h.layoutMode === 'VERTICAL' && h.childCount >= 3 && uniformChildren(h.childTypes)) {
    return 'list'
  }

  /* Grid heuristic: horizontal wrap or large rectangle of repeated children. */
  if (h.layoutMode === 'HORIZONTAL' && h.childCount >= 4 && uniformChildren(h.childTypes)) {
    return 'grid'
  }

  /* Tab-bar heuristic: short horizontal of equal-width children, bottom-aligned. */
  if (h.layoutMode === 'HORIZONTAL' && h.height <= 80 && h.childCount >= 3 && uniformChildren(h.childTypes)) {
    return 'tab-bar'
  }

  return 'section'
}

function uniformChildren(types: string[]): boolean {
  if (types.length < 2) return false
  const first = types[0]
  return types.every((t) => t === first)
}

function sharedPrefix(names: string[]): string {
  if (names.length === 0) return ''
  let prefix = names[0]
  for (const n of names.slice(1)) {
    while (!n.startsWith(prefix)) {
      prefix = prefix.slice(0, -1)
      if (!prefix) return ''
    }
  }
  return prefix
}
