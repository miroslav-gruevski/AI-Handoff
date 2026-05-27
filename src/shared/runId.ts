/** Monotonic id for correlating UI runs with main-thread responses. */
let nextRunId = 1

export function createRunId(): number {
  return nextRunId++
}
