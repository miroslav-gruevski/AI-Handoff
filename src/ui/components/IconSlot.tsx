/** @jsx h */
import { h, type ComponentChildren, type JSX } from 'preact'

export type IconSize = 16 | 24 | 32

type Props = {
  size: IconSize
  children: ComponentChildren
  class?: string
}

export function IconSlot({ size, children, class: className }: Props): JSX.Element {
  return (
    <span class={`icon-slot icon-slot--${size}${className ? ` ${className}` : ''}`} aria-hidden="true">
      {children}
    </span>
  )
}
