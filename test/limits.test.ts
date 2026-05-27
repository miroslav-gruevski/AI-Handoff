import { describe, expect, it } from 'vitest'

import { Budget, LIMITS, type ProgressTick } from '../src/main/limits'

describe('Budget', () => {
  it('starts with no warnings', () => {
    const b = new Budget()
    expect(b.warnings).toEqual([])
    expect(b.elapsedMs()).toBeGreaterThanOrEqual(0)
  })

  it('deduplicates warning lines', () => {
    const b = new Budget()
    b.warn('skipped a thing')
    b.warn('skipped a thing')
    b.warn('something else')
    expect(b.warnings).toEqual(['skipped a thing', 'something else'])
  })

  it('reports cancellation', () => {
    const b = new Budget()
    expect(b.shouldAbort()).toBe(false)
    b.cancel()
    expect(b.isCancelled()).toBe(true)
    expect(b.shouldAbort()).toBe(true)
  })

  it('aborts when elapsed exceeds wallClockMs', () => {
    const b = new Budget({ ...LIMITS, wallClockMs: 1 })
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        expect(b.shouldAbort()).toBe(true)
        resolve()
      }, 10)
    })
  })

  it('forwards progress ticks to the sink', () => {
    const ticks: ProgressTick[] = []
    const b = new Budget(LIMITS, (t) => ticks.push(t))
    b.reportProgress('tokens', 3, 10)
    b.reportProgress('snapshots', 1, 2)
    expect(ticks).toHaveLength(2)
    expect(ticks[0]).toMatchObject({ stage: 'tokens', current: 3, total: 10 })
    expect(ticks[1]).toMatchObject({ stage: 'snapshots', current: 1, total: 2 })
    expect(ticks[0].elapsedMs).toBeGreaterThanOrEqual(0)
  })

  it('shouldYield is true once yieldEveryMs has elapsed', () => {
    const b = new Budget({ ...LIMITS, yieldEveryMs: 0 })
    expect(b.shouldYield()).toBe(true)
    b.markYield()
    const b2 = new Budget({ ...LIMITS, yieldEveryMs: 60_000 })
    expect(b2.shouldYield()).toBe(false)
  })
})
