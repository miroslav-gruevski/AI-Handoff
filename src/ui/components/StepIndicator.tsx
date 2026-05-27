/** @jsx h */
import { IconMenuCheckmarkChecked16 } from '@create-figma-plugin/ui'
import { h, type JSX } from 'preact'

import { copy } from '../copy'
import { IconSlot } from './IconSlot'

export type WizardStep = 'setup' | 'generating' | 'export'

type Props = {
  active: WizardStep
}

const STEPS: WizardStep[] = ['setup', 'generating', 'export']

function stepIndex(step: WizardStep): number {
  return STEPS.indexOf(step)
}

function stepLabel(step: WizardStep): string {
  switch (step) {
    case 'setup':
      return copy.wizard.setup
    case 'generating':
      return copy.wizard.generate
    case 'export':
      return copy.wizard.export
  }
}

function stepNumber(index: number): string {
  return String(index + 1)
}

export function StepIndicator({ active }: Props): JSX.Element {
  const activeIdx = stepIndex(active)
  const progressPct = STEPS.length > 1 ? (activeIdx / (STEPS.length - 1)) * 100 : 0

  return (
    <nav class="step-indicator" aria-label="Progress">
      <div class="step-indicator__track">
        <div class="step-indicator__lines" aria-hidden="true">
          <span class="step-indicator__line step-indicator__line--track" />
          <span
            class="step-indicator__line step-indicator__line--progress"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <ol class="step-indicator__list">
          {STEPS.map((step, i) => {
            const state = i < activeIdx ? 'complete' : i === activeIdx ? 'active' : 'upcoming'
            return (
              <li
                key={step}
                class={`step-indicator__step step-indicator__step--${state}`}
                aria-current={state === 'active' ? 'step' : undefined}
              >
                <span class="step-indicator__circle" aria-hidden="true">
                  {state === 'complete' ? (
                    <IconSlot size={16} class="step-indicator__check">
                      <IconMenuCheckmarkChecked16 />
                    </IconSlot>
                  ) : (
                    <span class="step-indicator__number">{stepNumber(i)}</span>
                  )}
                </span>
                <span class="step-indicator__label">{stepLabel(step)}</span>
              </li>
            )
          })}
        </ol>
      </div>
    </nav>
  )
}
