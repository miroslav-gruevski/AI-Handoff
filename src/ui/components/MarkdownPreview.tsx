/** @jsx h */
import { IconChevronDown16, IconChevronUp16 } from '@create-figma-plugin/ui'
import { h, type JSX } from 'preact'

import type { SpecPayload } from '../../shared/specPayload'
import { copy } from '../copy'
import { IconLabel } from './IconLabel'

type Props = {
  payload: SpecPayload
  collapsed: boolean
  onToggle: () => void
}

export function MarkdownPreview({ payload, collapsed, onToggle }: Props): JSX.Element {
  const lineCount = payload.markdown.split('\n').length
  const toggleLabel = collapsed ? copy.preview.expand(lineCount) : copy.preview.collapseShort
  const Chevron = collapsed ? IconChevronDown16 : IconChevronUp16
  const headerLine = `${payload.suggestedFilename} · ${copy.preview.lines(lineCount)}`

  return (
    <section
      class={`preview-panel${collapsed ? ' preview-panel--collapsed' : ''}`}
      aria-label="Markdown preview"
    >
      <div class="preview-header">
        <p class="preview-header__line truncate-1" title={headerLine}>
          {headerLine}
        </p>
        <button type="button" class="preview-header__toggle" onClick={onToggle} aria-expanded={!collapsed}>
          <IconLabel icon={<Chevron />}>{toggleLabel}</IconLabel>
        </button>
      </div>
      {!collapsed ? <pre class="preview-pre">{payload.markdown}</pre> : null}
    </section>
  )
}
