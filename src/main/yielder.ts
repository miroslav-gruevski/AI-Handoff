import type { Budget } from './limits'

/**
 * Cooperative yield to the host. Long synchronous walks should call this in their inner loops
 * so Figma's canvas stays responsive and the Budget can detect cancellation between chunks.
 *
 * Returns `true` if the run should continue, `false` if `budget` was cancelled or exceeded its
 * wall-clock cap (callers should bail out of their loop in that case).
 */
export async function maybeYield(budget: Budget): Promise<boolean> {
  if (budget.shouldAbort()) return false
  if (!budget.shouldYield()) return true
  await new Promise<void>((resolve) => setTimeout(resolve, 0))
  budget.markYield()
  return !budget.shouldAbort()
}
