/** @jsx h */
import { Button } from '@create-figma-plugin/ui'
import { h } from 'preact'
import { Component, type ComponentChildren } from 'preact'

type Props = { children: ComponentChildren }

type State = { error: Error | null }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  render(): ComponentChildren {
    if (this.state.error) {
      return (
        <div class="error-boundary" role="alert">
          <p class="ui-title">Something went wrong</p>
          <p class="ui-body">Close and reopen the plugin. If it keeps happening, report the error below.</p>
          <pre class="error-boundary__detail">{this.state.error.message}</pre>
          <Button
            fullWidth
            onClick={() => {
              this.setState({ error: null })
            }}
          >
            Try again
          </Button>
        </div>
      )
    }
    return this.props.children
  }
}
