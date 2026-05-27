import { describe, expect, it } from 'vitest'

import { asyncBatch } from '../src/main/asyncBatch'
import { Budget, LIMITS } from '../src/main/limits'

describe('asyncBatch', () => {
  it('returns results in original order', async () => {
    const items = [1, 2, 3, 4, 5]
    const out = await asyncBatch(items, async (n) => n * 2, { concurrency: 2 })
    expect(out).toEqual([2, 4, 6, 8, 10])
  })

  it('maps errors to null without rejecting the whole batch', async () => {
    const items = [1, 2, 3]
    const out = await asyncBatch(
      items,
      async (n) => {
        if (n === 2) throw new Error('boom')
        return n
      },
      { concurrency: 2 }
    )
    expect(out).toEqual([1, null, 3])
  })

  it('respects bounded concurrency', async () => {
    let inflight = 0
    let max = 0
    const items = Array.from({ length: 12 }, (_, i) => i)
    await asyncBatch(
      items,
      async () => {
        inflight += 1
        max = Math.max(max, inflight)
        await new Promise((r) => setTimeout(r, 5))
        inflight -= 1
        return 0
      },
      { concurrency: 3 }
    )
    expect(max).toBe(3)
  })

  it('stops dispatching when budget is cancelled', async () => {
    const items = Array.from({ length: 50 }, (_, i) => i)
    const budget = new Budget(LIMITS)
    let processed = 0
    const out = await asyncBatch(
      items,
      async () => {
        processed += 1
        if (processed === 3) budget.cancel()
        return processed
      },
      { concurrency: 2, budget }
    )
    expect(out[0]).not.toBeNull()
    expect(out.filter((x) => x === null).length).toBeGreaterThan(0)
  })
})
