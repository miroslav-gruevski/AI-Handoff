/** @jsx h */
import { h, type ComponentChildren, type JSX } from 'preact'

import { IconSlot, type IconSize } from './IconSlot'

export type StatePanelVariant = 'error' | 'success'

type Props = {
  variant: StatePanelVariant
  icon: JSX.Element
  iconSize?: IconSize
  title: string
  body?: string
  children?: ComponentChildren
}

export function StatePanel({
  variant,
  icon,
  iconSize = 24,
  title,
  body,
  children
}: Props): JSX.Element {
  return (
    <div class={`state-panel state-panel--${variant}`} role={variant === 'error' ? 'alert' : 'status'}>
      <IconSlot size={iconSize} class="state-panel__icon">
        {icon}
      </IconSlot>
      <div class="state-panel__text">
        <span class="ui-title">{title}</span>
        {body ? <p class="ui-body">{body}</p> : null}
      </div>
      {children ? <div class="state-panel__actions">{children}</div> : null}
    </div>
  )
}
