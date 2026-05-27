/** @jsx h */
import {
  IconArrowDown16,
  IconCheckCircleFilled32,
  IconCircleInfo16,
  IconCode16
} from '@create-figma-plugin/ui'
import { h, type JSX } from 'preact'

import type { SpecPayload } from '../../shared/specPayload'
import { copy } from '../copy'
import { ButtonWithIcon } from './ButtonWithIcon'
import { IconLabel } from './IconLabel'

type Props = {
  payload: SpecPayload
  onCopy: () => void
  onDownloadPack: () => void
}

function exportMetaLine(payload: SpecPayload): string {
  const elapsedSec = (payload.meta.elapsedMs / 1000).toFixed(1)
  const parts: string[] = [payload.suggestedFilename]
  const { colors, typography, components } = payload.meta.tokenCounts
  if (colors > 0) parts.push(copy.chips.colors(colors))
  if (typography > 0) parts.push(copy.chips.typography(typography))
  if (components > 0) parts.push(copy.chips.components(components))
  if (payload.meta.sectionSnapshotCount > 0) {
    parts.push(copy.chips.sections(payload.meta.sectionSnapshotCount))
  }
  parts.push(`${elapsedSec}s`)
  return parts.join(' · ')
}

export function DoneHeader({ payload, onCopy, onDownloadPack }: Props): JSX.Element {
  const hasVisualPack = payload.images.length > 0 && !payload.meta.imagesStrippedForTransport
  const packStripped = Boolean(payload.meta.imagesStrippedForTransport)
  const isDocument = payload.meta.mode === 'design-system'
  const copyLabel = isDocument ? copy.export.copyDesign : copy.export.copyScreen
  const metaLine = exportMetaLine(payload)

  return (
    <header class="done-header">
      <div class="done-header__success">
        <span class="done-header__icon-well" aria-hidden="true">
          <IconCheckCircleFilled32 />
        </span>
        <div class="done-header__titles">
          <span class="ui-title">{copy.done.headline}</span>
          <p class="ui-caption done-header__subhead">{copy.done.subhead}</p>
          <p class="ui-caption done-header__meta truncate-1" title={metaLine}>
            {metaLine}
          </p>
        </div>
      </div>
      <div class="done-header__actions">
        <ButtonWithIcon fullWidth icon={<IconCode16 />} onClick={onCopy}>
          {copyLabel}
        </ButtonWithIcon>
        {hasVisualPack ? (
          <ButtonWithIcon fullWidth secondary icon={<IconArrowDown16 />} onClick={onDownloadPack}>
            {copy.export.downloadPack}
          </ButtonWithIcon>
        ) : null}
      </div>
      {hasVisualPack ? (
        <IconLabel class="done-header__hint" icon={<IconCircleInfo16 />} muted>
          {copy.export.downloadHint}
        </IconLabel>
      ) : packStripped ? (
        <p class="ui-caption done-header__hint">{copy.export.packStripped}</p>
      ) : isDocument ? (
        <p class="ui-caption done-header__hint">{copy.export.noVisuals}</p>
      ) : null}
    </header>
  )
}
