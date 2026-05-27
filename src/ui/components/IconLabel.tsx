/** @jsx h */
import { h, type ComponentChildren, type JSX } from 'preact'

import { IconSlot, type IconSize } from './IconSlot'

type Props = {
  icon: ComponentChildren
  children: ComponentChildren
  muted?: boolean
  size?: IconSize
  class?: string
}

export function IconLabel({ icon, children, muted, size = 16, class: className }: Props): JSX.Element {
  return (
    <span class={`icon-label${muted ? ' icon-label--muted' : ''}${className ? ` ${className}` : ''}`}>
      <IconSlot size={size}>{icon}</IconSlot>
      <span class="icon-label__text">{children}</span>
    </span>
  )
}
