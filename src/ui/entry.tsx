/** @jsx h */
import { render } from '@create-figma-plugin/ui'
import { h, type JSX } from 'preact'

import '!../ui.css'
import { App } from './App'
import { ErrorBoundary } from './components/ErrorBoundary'

function Root(): JSX.Element {
  return (
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  )
}

export default render(Root)
