/** @jsx h */
import { LoadingIndicator, Text } from '@create-figma-plugin/ui'
import { h, type JSX } from 'preact'
import { useEffect, useState } from 'preact/hooks'

import type { ProgressStage } from '../../shared/designMd'
import type { SpecMode } from '../../shared/specPayload'
import { copy } from '../copy'
import { overallPercent, runningHeadline, stageDetail } from '../progress'
import { IconSlot } from './IconSlot'

type Props = {
  stage: ProgressStage
  current: number
  total: number
  elapsedMs: number
  startedAt: number
  mode: SpecMode
  includeThumbnail: boolean
  includeSectionSnapshots: boolean
}

export function RunningPanel({
  stage,
  current,
  total,
  elapsedMs,
  startedAt,
  mode,
  includeThumbnail,
  includeSectionSnapshots
}: Props): JSX.Element {
  const visual = { includeThumbnail, includeSectionSnapshots }
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 200)
    return () => window.clearInterval(id)
  }, [])
  const liveMs = Math.max(elapsedMs, startedAt > 0 ? now - startedAt : 0)
  const percent = overallPercent({ stage, current, total, mode, visual })
  const indeterminate = total === 0
  const detail = stageDetail(stage, current, total, mode, visual)
  const elapsed = `${(liveMs / 1000).toFixed(1)}s`
  const ariaText = `${copy.generate.headline}, ${percent} percent`

  const headline = runningHeadline(stage)

  return (
    <section
      class="running-panel"
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={headline}
    >
      <div class="running-panel__head ui-stack ui-stack--tight">
        <div class="running-panel__headline ui-row">
          <IconSlot size={16} class="running-panel__spinner">
            <LoadingIndicator />
          </IconSlot>
          <Text class="ui-title">{headline}</Text>
        </div>
        <p class="ui-caption running-panel__reassurance">{copy.generate.reassurance}</p>
      </div>
      <div class="running-panel__track-wrap">
        <div
          class={`progress-track progress-track--overall${indeterminate ? ' progress-track--indeterminate' : ''}`}
          role="progressbar"
          aria-valuenow={indeterminate ? undefined : percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuetext={ariaText}
        >
          <div
            class={`progress-bar progress-bar--overall${indeterminate ? ' progress-bar--indeterminate' : ''}`}
            style={indeterminate ? undefined : { width: `${percent}%` }}
          />
        </div>
      </div>
      <p class="ui-body running-panel__detail">{detail} · {elapsed}</p>
    </section>
  )
}
