/** @jsx h */
import { IconCode16 } from '@create-figma-plugin/ui'
import { h, type JSX } from 'preact'

import type { SetupOutputSummary } from '../setupOutputSummary'
import { SetupRowCard } from './SetupRowCard'

type Props = {
  summary: SetupOutputSummary
}

export function OutputLine({ summary }: Props): JSX.Element {
  return (
    <SetupRowCard
      tone="artifact"
      icon={<IconCode16 />}
      title={summary.filename}
      detail={summary.detail}
    />
  )
}
