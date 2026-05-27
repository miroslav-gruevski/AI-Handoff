/** @jsx h */
import { IconWarning16 } from '@create-figma-plugin/ui'
import { h, type JSX } from 'preact'

import { copy } from '../copy'
import { IconSlot } from './IconSlot'

type Props = {
  warnings: string[]
  open: boolean
  onToggle: () => void
}

export function WarningsStrip({ warnings, open, onToggle }: Props): JSX.Element | null {
  if (warnings.length === 0) return null
  const triggerLabel = open
    ? copy.banner.warningsHide
    : `${copy.banner.warningsTitle(warnings.length)} · ${copy.banner.warningsToggle}`

  return (
    <section class="warnings-strip" aria-label="Generator notes">
      <button type="button" class="warnings-trigger" onClick={onToggle} aria-expanded={open}>
        <IconSlot size={16} class="warnings-trigger__icon">
          <IconWarning16 />
        </IconSlot>
        <span class="warnings-trigger__label">{triggerLabel}</span>
      </button>
      {open ? (
        <ul class="warnings-list">
          {warnings.map((w, i) => (
            <li key={i} class="warnings-list-item">
              <p class="warnings-list-item__text">{w}</p>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
