import { describe, expect, it } from 'vitest'

import { overallPercent, orderedStages, progressSteps } from '../../src/ui/progress'

const screenVisual = (includeThumbnail: boolean, includeSectionSnapshots: boolean) => ({
  includeThumbnail,
  includeSectionSnapshots
})

describe('progress helper', () => {
  it('orders document stages with page load first', () => {
    expect(orderedStages('design-system', screenVisual(false, false))).toEqual([
      'reading-tokens',
      'walking-nodes',
      'resolving-components',
      'building-markdown'
    ])
  })

  it('orders screen stages with thumbnail when enabled', () => {
    expect(orderedStages('screen', screenVisual(true, false))).toEqual([
      'walking-nodes',
      'resolving-components',
      'rendering-thumbnail',
      'building-markdown'
    ])
  })

  it('includes section export step when enabled', () => {
    expect(orderedStages('screen', screenVisual(false, true))).toEqual([
      'walking-nodes',
      'resolving-components',
      'exporting-sections',
      'building-markdown'
    ])
  })

  it('omits thumbnail step when disabled', () => {
    expect(orderedStages('screen', screenVisual(false, false))).toEqual([
      'walking-nodes',
      'resolving-components',
      'building-markdown'
    ])
  })

  it('keeps percent monotonic across walk then resolve', () => {
    const mode = 'screen' as const
    const visual = screenVisual(true, false)
    const walkMid = overallPercent({
      stage: 'walking-nodes',
      current: 400,
      total: 800,
      mode,
      visual
    })
    const walkEnd = overallPercent({
      stage: 'walking-nodes',
      current: 800,
      total: 800,
      mode,
      visual
    })
    const resolveStart = overallPercent({
      stage: 'resolving-components',
      current: 0,
      total: 24,
      mode,
      visual
    })
    expect(walkMid).toBeLessThan(walkEnd)
    expect(resolveStart).toBeGreaterThanOrEqual(walkEnd)
  })

  it('caps at 99 until done', () => {
    const p = overallPercent({
      stage: 'building-markdown',
      current: 1,
      total: 1,
      mode: 'screen',
      visual: screenVisual(false, false)
    })
    expect(p).toBeLessThanOrEqual(99)
  })

  it('marks earlier steps done when resolving', () => {
    const steps = progressSteps('resolving-components', 'screen', screenVisual(true, false))
    expect(steps[0].state).toBe('done')
    expect(steps[1].state).toBe('active')
    expect(steps[2].state).toBe('pending')
  })
})
