/** @jsx h */
import { IconLayerFrame16, IconTarget16 } from '@create-figma-plugin/ui'
import { h, type JSX } from 'preact'

import { copy } from '../copy'
import { SetupRowCard } from './SetupRowCard'

type Props = {
  isScreenMode: boolean
  selectionCount: number
  selectionSummary: string
}

export function SelectionCard({
  isScreenMode,
  selectionCount,
  selectionSummary
}: Props): JSX.Element | null {
  if (!isScreenMode) return null

  if (selectionCount === 0) {
    return (
      <SetupRowCard
        tone="empty"
        icon={<IconTarget16 />}
        title={copy.empty.headline}
        detail={copy.empty.body}
      />
    )
  }

  const nodeMeta =
    selectionCount === 1 ? copy.selection.nodeOne : copy.selection.nodeMany(selectionCount)

  return (
    <SetupRowCard
      tone="context"
      icon={<IconLayerFrame16 />}
      title={selectionSummary}
      detail={nodeMeta}
    />
  )
}
