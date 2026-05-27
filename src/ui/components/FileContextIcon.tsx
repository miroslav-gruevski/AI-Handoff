/** @jsx h */
import { h, type JSX } from 'preact'

type Props = {
  size?: number
}

/** Neutral file glyph for the open Figma document row (not the app logo). */
export function FileContextIcon({ size = 16 }: Props): JSX.Element {
  return (
    <span class="file-context-icon" aria-hidden="true">
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path
          fill="currentColor"
          fill-opacity="0.9"
          d="M4 1.5h5.2L13 5.3v9.2a.8.8 0 0 1-.8.8H4a.8.8 0 0 1-.8-.8V2.3a.8.8 0 0 1 .8-.8Z"
        />
        <path fill="currentColor" fill-opacity="0.45" d="M9.2 1.5V5H13l-3.8-3.5Z" />
        <path
          stroke="currentColor"
          stroke-opacity="0.35"
          stroke-width="0.8"
          d="M5.2 8h5.6M5.2 10.2h4"
          stroke-linecap="round"
        />
      </svg>
    </span>
  )
}
