/** @jsx h */
import {
  Disclosure,
  IconLayerFrame16,
  IconLayerGroup16,
  IconWarning32,
  SegmentedControl
} from '@create-figma-plugin/ui'
import { h, type JSX } from 'preact'
import { useEffect, useState } from 'preact/hooks'

import type { SpecMode } from '../../shared/specPayload'
import type { SetupLayoutFlags } from '../../shared/uiSize'
import { copy } from '../copy'
import { scopeHelpLine, setupOutputSummary } from '../setupOutputSummary'
import { DocumentCard } from './DocumentCard'
import { IconLabel } from './IconLabel'
import { OptionField } from './OptionField'
import { OutputLine } from './OutputLine'
import { SectionLabel } from './SectionLabel'
import { SelectionCard } from './SelectionCard'
import { StatePanel } from './StatePanel'

type Props = {
  mode: SpecMode
  includeThumbnail: boolean
  includeSectionSnapshots: boolean
  dedupeColors: boolean
  selectionCount: number
  selectionSummary: string
  isRunning: boolean
  error: string | null
  errorDetails: string | null
  onModeChange: (mode: SpecMode) => void
  onThumbnailChange: (value: boolean) => void
  onSectionsChange: (value: boolean) => void
  onDedupeChange: (value: boolean) => void
  onRetry: () => void
  onStartOver: () => void
  onLayoutChange?: (layout: SetupLayoutFlags) => void
}

function canShowOutput(mode: SpecMode, selectionCount: number, hasError: boolean, isRunning: boolean): boolean {
  if (hasError || isRunning) return false
  if (mode === 'design-system') return true
  return selectionCount > 0
}

export function SetupScreen({
  mode,
  includeThumbnail,
  includeSectionSnapshots,
  dedupeColors,
  selectionCount,
  selectionSummary,
  isRunning,
  error,
  errorDetails,
  onModeChange,
  onThumbnailChange,
  onSectionsChange,
  onDedupeChange,
  onRetry,
  onStartOver,
  onLayoutChange
}: Props): JSX.Element {
  const [optionsOpen, setOptionsOpen] = useState(false)
  const isScreenMode = mode === 'screen'
  const output = setupOutputSummary(mode, includeThumbnail, includeSectionSnapshots)
  const scopeHelp = scopeHelpLine(mode, includeThumbnail, includeSectionSnapshots)
  const showOutput = canShowOutput(mode, selectionCount, Boolean(error), isRunning)

  useEffect(() => {
    const id = window.setTimeout(
      () =>
        onLayoutChange?.({
          optionsOpen,
          showOutput,
          hasError: Boolean(error),
          isScreenMode
        }),
      50
    )
    return () => window.clearTimeout(id)
  }, [optionsOpen, mode, selectionCount, error, isRunning, showOutput, isScreenMode, onLayoutChange])

  return (
    <main class={`app-body setup-screen${isRunning ? ' app-body--running' : ''}`}>
      <div class="setup-screen__inner ui-stack">
        <fieldset class="ui-fieldset ui-stack ui-stack--tight">
          <legend class="ui-section-label">{copy.setup.scopeLabel}</legend>
          <div class={`segmented-control-wrap${isRunning ? ' segmented-control-wrap--disabled' : ''}`}>
            <SegmentedControl
              value={mode}
              options={[
                {
                  value: 'screen',
                  children: (
                    <IconLabel class="scope-option" icon={<IconLayerFrame16 />}>
                      {copy.scope.screen}
                    </IconLabel>
                  )
                },
                {
                  value: 'design-system',
                  children: (
                    <IconLabel class="scope-option" icon={<IconLayerGroup16 />}>
                      {copy.scope.document}
                    </IconLabel>
                  )
                }
              ]}
              onValueChange={(value) =>
                onModeChange(value === 'design-system' ? 'design-system' : 'screen')
              }
              disabled={isRunning}
            />
          </div>
          <p class="ui-caption setup-scope-help">{scopeHelp}</p>
        </fieldset>

        {error ? (
          <StatePanel
            variant="error"
            icon={<IconWarning32 />}
            iconSize={32}
            title={copy.error.headline}
            body={error}
          >
            <p class="ui-caption">{copy.error.hint}</p>
            {errorDetails ? (
              <details class="error-details-block">
                <summary class="error-details-block__toggle">{copy.error.detailsToggle}</summary>
                <pre class="error-details">{errorDetails}</pre>
              </details>
            ) : null}
            <div class="state-panel__action-row">
              <button type="button" class="text-link" onClick={onRetry}>
                {copy.error.retry}
              </button>
              <button type="button" class="text-link text-link--muted" onClick={onStartOver}>
                {copy.done.startOver}
              </button>
            </div>
          </StatePanel>
        ) : null}

        {!error && isScreenMode ? (
          <section class="setup-block ui-stack ui-stack--tight">
            <SectionLabel>{copy.setup.selectionLabel}</SectionLabel>
            <SelectionCard
              isScreenMode={isScreenMode}
              selectionCount={selectionCount}
              selectionSummary={selectionSummary}
            />
          </section>
        ) : null}

        {!error && !isScreenMode ? (
          <section class="setup-block ui-stack ui-stack--tight">
            <SectionLabel>{copy.setup.documentLabel}</SectionLabel>
            <DocumentCard />
          </section>
        ) : null}

        {showOutput ? (
          <section class="setup-block ui-stack ui-stack--tight">
            <SectionLabel>{copy.setup.outputLabel}</SectionLabel>
            <OutputLine summary={output} />
          </section>
        ) : null}

        {!error && !isRunning ? (
          <div class="setup-options">
            <Disclosure
              title={copy.setup.optionsTitle}
              open={optionsOpen}
              onClick={() => setOptionsOpen(!optionsOpen)}
            >
              <div class="ui-stack ui-stack--tight setup-options__list">
                {isScreenMode ? (
                  <div class="ui-stack ui-stack--tight">
                    <OptionField
                      value={includeThumbnail}
                      onValueChange={onThumbnailChange}
                      disabled={isRunning}
                      label={copy.thumbnail.label}
                      hint={copy.thumbnail.hint}
                    />
                    <OptionField
                      value={includeSectionSnapshots}
                      onValueChange={onSectionsChange}
                      disabled={isRunning}
                      label={copy.sections.label}
                      hint={copy.sections.hint}
                    />
                  </div>
                ) : null}
                <OptionField
                  value={dedupeColors}
                  onValueChange={onDedupeChange}
                  disabled={isRunning}
                  label={copy.dedupe.label}
                  hint={copy.dedupe.hint}
                />
              </div>
            </Disclosure>
          </div>
        ) : null}
      </div>
    </main>
  )
}
