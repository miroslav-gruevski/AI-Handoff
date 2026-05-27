import { describe, expect, it } from 'vitest'

import { resolveHandoffRoot, selectionSummary } from '../src/main/collectSelection'

function mockNode(type: string, id: string, name: string, parent: SceneNode | null = null): SceneNode {
  return { type, id, name, parent } as SceneNode
}

describe('resolveHandoffRoot', () => {
  it('returns the frame when a child layer is selected', () => {
    const frame = mockNode('FRAME', 'f1', 'Calibration')
    const text = mockNode('TEXT', 't1', 'Label', frame)
    expect(resolveHandoffRoot(text)?.id).toBe('f1')
    expect(resolveHandoffRoot(text)?.name).toBe('Calibration')
  })

  it('returns the nearest handoff root for nested groups', () => {
    const frame = mockNode('FRAME', 'f1', 'Screen')
    const group = mockNode('GROUP', 'g1', 'Group', frame)
    const rect = mockNode('RECTANGLE', 'r1', 'Box', group)
    expect(resolveHandoffRoot(rect)?.id).toBe('g1')
  })

  it('returns null when nothing handoff-like is in the ancestry', () => {
    const page = mockNode('PAGE', 'p1', 'Page', null)
    const slice = mockNode('SLICE', 's1', 'Slice', page)
    expect(resolveHandoffRoot(slice)).toBeNull()
  })
})

describe('selectionSummary', () => {
  it('formats multiple roots', () => {
    const a = mockNode('FRAME', '1', 'Alpha')
    const b = mockNode('FRAME', '2', 'Beta')
    expect(selectionSummary([a, b])).toBe('Alpha, Beta')
  })
})
