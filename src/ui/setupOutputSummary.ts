import type { SpecMode } from '../shared/specPayload'
import { copy } from './copy'

export type SetupOutputSummary = {
  filename: string
  detail: string
}

export function scopeHelpLine(
  mode: SpecMode,
  includeThumbnail: boolean,
  includeSectionSnapshots: boolean
): string {
  if (mode === 'design-system') {
    return copy.scopeHelp.document
  }
  if (includeThumbnail && includeSectionSnapshots) {
    return copy.scopeHelp.screenWithPack
  }
  if (includeThumbnail) {
    return copy.scopeHelp.screenWithThumb
  }
  if (includeSectionSnapshots) {
    return copy.scopeHelp.screenWithPackSections
  }
  return copy.scopeHelp.screenTokensOnly
}

export function setupOutputSummary(
  mode: SpecMode,
  includeThumbnail: boolean,
  includeSectionSnapshots: boolean
): SetupOutputSummary {
  if (mode === 'design-system') {
    return {
      filename: 'DESIGN.md',
      detail: copy.setup.output.design
    }
  }
  if (includeThumbnail && includeSectionSnapshots) {
    return {
      filename: 'SCREEN.md',
      detail: copy.setup.output.screenFull
    }
  }
  if (includeThumbnail) {
    return {
      filename: 'SCREEN.md',
      detail: copy.setup.output.screenThumbOnly
    }
  }
  if (includeSectionSnapshots) {
    return {
      filename: 'SCREEN.md',
      detail: copy.setup.output.screenSectionsOnly
    }
  }
  return {
    filename: 'SCREEN.md',
    detail: copy.setup.output.screenTokensOnly
  }
}
