import { SHARED_PLUGIN_NS } from '../constants'

const KEY = 'stableId'
const ALPH = '0123456789abcdefghijklmnopqrstuvwxyz'

function nanoid12(): string {
  let s = ''
  for (let i = 0; i < 12; i++) {
    s += ALPH[Math.floor(Math.random() * ALPH.length)]
  }
  return s
}

/** Persist a stable id on the node (use sparingly: selection roots, relaunch). */
export function ensureStableId(node: SceneNode | PageNode): string {
  const existing = node.getSharedPluginData(SHARED_PLUGIN_NS, KEY)
  if (existing) return existing
  const id = nanoid12()
  try {
    node.setSharedPluginData(SHARED_PLUGIN_NS, KEY, id)
  } catch {
    return `session-${node.id}`
  }
  return id
}

/**
 * Fast id for tree walks. Reads plugin data if already set, otherwise uses the Figma
 * node id. Does not write to the file, so walking a 5k-node screen stays fast.
 */
export function walkStableId(node: SceneNode | PageNode): string {
  try {
    const existing = node.getSharedPluginData(SHARED_PLUGIN_NS, KEY)
    if (existing) return existing
  } catch {
    /* ignore */
  }
  return node.id
}
