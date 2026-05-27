/** @jsx h */
import { Button, type ButtonProps } from '@create-figma-plugin/ui'
import { h, type ComponentChildren, type JSX } from 'preact'

import { IconSlot, type IconSize } from './IconSlot'

type Props = Omit<ButtonProps, 'children'> & {
  icon: ComponentChildren
  iconSize?: IconSize
  children: ComponentChildren
}

export function ButtonWithIcon({
  icon,
  iconSize = 16,
  children,
  ...buttonProps
}: Props): JSX.Element {
  return (
    <Button {...buttonProps}>
      <span class="button-content">
        <IconSlot size={iconSize} class="button-content__icon">
          {icon}
        </IconSlot>
        <span class="button-content__label">{children}</span>
      </span>
    </Button>
  )
}
