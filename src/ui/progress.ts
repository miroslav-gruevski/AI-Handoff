import type { ProgressStage } from '../shared/designMd'
import type { SpecMode } from '../shared/specPayload'

import { copy } from './copy'

export type VisualExportPrefs = {
  includeThumbnail: boolean
  includeSectionSnapshots: boolean
}

export type ProgressInput = {
  stage: ProgressStage
  current: number
  total: number
  mode: SpecMode
  visual: VisualExportPrefs
}

export type StepState = 'done' | 'active' | 'pending'

export type ProgressStep = {
  stage: ProgressStage
  label: string
  state: StepState
}

function weightsFor(mode: SpecMode, visual: VisualExportPrefs): Record<ProgressStage, number> {
  if (mode === 'design-system') {
    return {
      'reading-tokens': 15,
      'walking-nodes': 55,
      'resolving-components': 20,
      'rendering-thumbnail': 0,
      'exporting-sections': 0,
      'building-markdown': 10,
      'almost-done': 0
    }
  }
  const walk = visual.includeThumbnail || visual.includeSectionSnapshots ? 48 : 62
  const resolve = visual.includeThumbnail || visual.includeSectionSnapshots ? 22 : 28
  return {
    'reading-tokens': 0,
    'walking-nodes': walk,
    'resolving-components': resolve,
    'rendering-thumbnail': visual.includeThumbnail ? 10 : 0,
    'exporting-sections': visual.includeSectionSnapshots ? 12 : 0,
    'building-markdown': 8,
    'almost-done': 0
  }
}

export function orderedStages(mode: SpecMode, visual: VisualExportPrefs): ProgressStage[] {
  if (mode === 'design-system') {
    return ['reading-tokens', 'walking-nodes', 'resolving-components', 'building-markdown']
  }
  const stages: ProgressStage[] = ['walking-nodes', 'resolving-components']
  if (visual.includeThumbnail) stages.push('rendering-thumbnail')
  if (visual.includeSectionSnapshots) stages.push('exporting-sections')
  stages.push('building-markdown')
  return stages
}

function normalizeStage(stage: ProgressStage, stages: ProgressStage[]): ProgressStage {
  if (stages.includes(stage)) return stage
  if (stage === 'reading-tokens') return stages[0]
  if (stage === 'almost-done') return stages[stages.length - 1]
  return stages[0]
}

function stepLabel(stage: ProgressStage): string {
  switch (stage) {
    case 'reading-tokens':
      return copy.steps.loadPages
    case 'walking-nodes':
      return copy.steps.walk
    case 'resolving-components':
      return copy.steps.resolve
    case 'rendering-thumbnail':
      return copy.steps.thumbnail
    case 'exporting-sections':
      return copy.steps.sections
    case 'building-markdown':
      return copy.steps.build
    default:
      return copy.steps.walk
  }
}

export function progressSteps(
  stage: ProgressStage,
  mode: SpecMode,
  visual: VisualExportPrefs
): ProgressStep[] {
  const stages = orderedStages(mode, visual)
  const active = normalizeStage(stage, stages)
  const activeIndex = stages.indexOf(active)
  return stages.map((s, i) => ({
    stage: s,
    label: stepLabel(s),
    state: i < activeIndex ? 'done' : i === activeIndex ? 'active' : 'pending'
  }))
}

export function overallPercent(input: ProgressInput): number {
  const stages = orderedStages(input.mode, input.visual)
  const weights = weightsFor(input.mode, input.visual)
  const stage = normalizeStage(input.stage, stages)
  const stageIndex = stages.indexOf(stage)
  let completed = 0
  for (let i = 0; i < stageIndex; i++) {
    completed += weights[stages[i]]
  }
  const stageFrac = input.total > 0 ? input.current / input.total : 0.5
  const current = weights[stage] * stageFrac
  return Math.min(99, Math.round(completed + current))
}

export function stageDetail(
  stage: ProgressStage,
  current: number,
  total: number,
  mode: SpecMode,
  visual: VisualExportPrefs
): string {
  const normalized = normalizeStage(stage, orderedStages(mode, visual))
  switch (normalized) {
    case 'reading-tokens':
      return total > 0 ? copy.running.pagesDetail(current, total) : copy.running.readingTokens
    case 'walking-nodes':
      if (total > 0) return copy.running.pagesDetail(current, total)
      return mode === 'design-system' ? copy.running.walkingPages : copy.running.walkingNodes
    case 'resolving-components':
      return total > 0 ? copy.running.componentsDetail(current, total) : copy.running.resolvingComponents
    case 'rendering-thumbnail':
      return copy.running.renderingThumbnail
    case 'exporting-sections':
      return total > 0 ? copy.running.sectionsDetail(current, total) : copy.running.exportingSections
    case 'building-markdown':
      return copy.running.buildingMarkdown
    default:
      return copy.running.overall
  }
}

export function runningHeadline(stage: ProgressStage): string {
  switch (stage) {
    case 'reading-tokens':
      return copy.running.readingTokens
    case 'walking-nodes':
      return copy.running.walkingNodes
    case 'resolving-components':
      return copy.running.resolvingComponents
    case 'rendering-thumbnail':
      return copy.running.renderingThumbnail
    case 'exporting-sections':
      return copy.running.exportingSections
    case 'building-markdown':
      return copy.running.buildingMarkdown
    case 'almost-done':
      return copy.running.almostDone
    default:
      return copy.running.overall
  }
}
