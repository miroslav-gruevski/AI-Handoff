import type { Budget } from './limits'

/**
 * Run `fn` over `items` with bounded parallelism. Preserves input order in the result array.
 *
 * In `dynamic-page` access mode, every Figma async getter is a round-trip to the host
 * (typically ~1-15ms each). Sequential awaits make large catalogs glacial; unbounded
 * `Promise.all` can throttle or stall the plugin sandbox. A small worker pool is the
 * empirical sweet spot.
 *
 * The optional `budget` makes the batch cancel-aware: when the budget is exceeded the worker
 * pool stops dispatching new tasks and unfinished slots become `null`.
 */
export async function asyncBatch<T, R>(
  items: readonly T[],
  fn: (item: T, index: number) => Promise<R>,
  options: { concurrency: number; budget?: Budget } = { concurrency: 8 }
): Promise<Array<R | null>> {
  const out: Array<R | null> = new Array(items.length).fill(null)
  if (items.length === 0) return out
  const concurrency = Math.max(1, Math.min(options.concurrency, items.length))

  let nextIndex = 0
  const budget = options.budget ?? null

  async function worker(): Promise<void> {
    while (true) {
      if (budget?.shouldAbort()) return
      const i = nextIndex++
      if (i >= items.length) return
      try {
        out[i] = await fn(items[i], i)
      } catch (e) {
        if (budget) {
          const detail = e instanceof Error ? e.message : String(e)
          budget.warn(`A background task failed and was skipped (${detail}).`)
        }
        out[i] = null
      }
    }
  }

  const workers: Promise<void>[] = []
  for (let i = 0; i < concurrency; i++) workers.push(worker())
  await Promise.all(workers)
  return out
}
