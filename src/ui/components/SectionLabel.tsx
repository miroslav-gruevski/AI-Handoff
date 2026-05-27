/** @jsx h */
import { h, type JSX } from 'preact'

type Props = {
  children: string
}

export function SectionLabel({ children }: Props): JSX.Element {
  return <p class="ui-section-label">{children}</p>
}
