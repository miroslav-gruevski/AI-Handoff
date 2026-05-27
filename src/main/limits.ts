/**
 * Cooperative generation budget. Figma's plugin API has no documented timeouts, but real
 * ceilings exist (memory, postMessage payload size, browser responsiveness watchdog).
 * `Budget` lets the pipeline cooperatively respect them and surface partial output.
 */

import type { ProgressStage } from '../shared/designMd'

/** Walk / wall-clock limits for Budget. Raster caps live in `designMd/exportImage.ts` (`IMAGE_LIMITS`). */
export type Limits = {
  asyncConcurrency: number
  wallClockMs: number
  wallClockSoftMs: number
  yieldEveryMs: number
  markdownSoftMaxBytes: number
}

export const LIMITS: Limits = {
  asyncConcurrency: 6,
  wallClockMs: 30_000,
  wallClockSoftMs: 20_000,
  yieldEveryMs: 250,
  markdownSoftMaxBytes: 1 * 1024 * 1024
}

export type ProgressTick = {
  stage: ProgressStage
  current: number
  total: number
  elapsedMs: number
}

export type ProgressSink = (tick: ProgressTick) => void

export class Budget {
  private readonly limits: Limits
  private readonly startedAt: number
  private readonly progress: ProgressSink | null
  private cancelled = false
  private lastYield: number
  readonly warnings: string[] = []

  constructor(limits: Limits = LIMITS, progress: ProgressSink | null = null) {
    this.limits = limits
    this.progress = progress
    this.startedAt = Date.now()
    this.lastYield = this.startedAt
  }

  get limitsConfig(): Limits {
    return this.limits
  }

  elapsedMs(): number {
    return Date.now() - this.startedAt
  }

  remainingMs(): number {
    return Math.max(0, this.limits.wallClockMs - this.elapsedMs())
  }

  shouldAbort(): boolean {
    if (this.cancelled) return true
    return this.elapsedMs() >= this.limits.wallClockMs
  }

  cancel(): void {
    this.cancelled = true
  }

  isCancelled(): boolean {
    return this.cancelled
  }

  shouldYield(): boolean {
    return Date.now() - this.lastYield >= this.limits.yieldEveryMs
  }

  markYield(): void {
    this.lastYield = Date.now()
  }

  warn(line: string): void {
    if (!this.warnings.includes(line)) this.warnings.push(line)
  }

  reportProgress(stage: ProgressStage, current: number, total: number): void {
    if (!this.progress) return
    this.progress({ stage, current, total, elapsedMs: this.elapsedMs() })
  }
}
