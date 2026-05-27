/** @jsx h */
import { Checkbox } from '@create-figma-plugin/ui'
import { h, type JSX } from 'preact'

type Props = {
  value: boolean
  onValueChange: (value: boolean) => void
  disabled?: boolean
  label: string
  hint: string
}

/** Checkbox + title on one line; hint below, indented to match label text. */
export function OptionField({ value, onValueChange, disabled, label, hint }: Props): JSX.Element {
  return (
    <div class="option-row">
      <Checkbox value={value} onValueChange={onValueChange} disabled={disabled}>
        <span class="option-row__title">{label}</span>
      </Checkbox>
      <p class="ui-caption option-row__hint">{hint}</p>
    </div>
  )
}
