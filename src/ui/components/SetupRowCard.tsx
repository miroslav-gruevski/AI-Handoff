/** @jsx h */
import { h, type ComponentChildren, type JSX } from 'preact'

import { IconSlot } from './IconSlot'

export type SetupRowCardTone = 'context' | 'artifact' | 'empty'

type Props = {
  tone: SetupRowCardTone
  icon: ComponentChildren
  title: string
  detail?: string
}

export function SetupRowCard({ tone, icon, title, detail }: Props): JSX.Element {
  return (
    <div class={`setup-row-card setup-row-card--${tone}`}>
      <span class="setup-icon-well" aria-hidden="true">
        <IconSlot size={16}>{icon}</IconSlot>
      </span>
      <div class="setup-row-card__copy">
        <p
          class={
            tone === 'artifact'
              ? 'setup-row-card__filename'
              : 'ui-title setup-row-card__title'
          }
        >
          {title}
        </p>
        {detail ? <p class="ui-caption setup-row-card__detail">{detail}</p> : null}
      </div>
    </div>
  )
}
