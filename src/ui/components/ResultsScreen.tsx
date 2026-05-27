/** @jsx h */
import { Disclosure } from '@create-figma-plugin/ui'
import { h, type JSX } from 'preact'
import { useState } from 'preact/hooks'

import type { SpecPayload } from '../../shared/specPayload'
import { copy } from '../copy'
import { DoneHeader } from './DoneHeader'
import { MarkdownPreview } from './MarkdownPreview'
import { WarningsStrip } from './WarningsStrip'

type Props = {
  payload: SpecPayload
  previewCollapsed: boolean
  warningsOpen: boolean
  onCopy: () => void
  onDownloadPack: () => void
  onTogglePreview: () => void
  onToggleWarnings: () => void
}

export function ResultsScreen({
  payload,
  previewCollapsed,
  warningsOpen,
  onCopy,
  onDownloadPack,
  onTogglePreview,
  onToggleWarnings
}: Props): JSX.Element {
  const [detailsOpen, setDetailsOpen] = useState(true)
  const hasWarnings = payload.meta.warnings.length > 0

  return (
    <div class="results-screen">
      <DoneHeader payload={payload} onCopy={onCopy} onDownloadPack={onDownloadPack} />
      <div class={`results-screen__details${detailsOpen ? ' results-screen__details--open' : ''}`}>
        <Disclosure
          title={copy.export.detailsTitle}
          open={detailsOpen}
          onClick={() => setDetailsOpen(!detailsOpen)}
        >
          <div class="details-panel">
            {hasWarnings ? (
              <WarningsStrip
                warnings={payload.meta.warnings}
                open={warningsOpen}
                onToggle={onToggleWarnings}
              />
            ) : null}
            <MarkdownPreview payload={payload} collapsed={previewCollapsed} onToggle={onTogglePreview} />
          </div>
        </Disclosure>
      </div>
    </div>
  )
}
