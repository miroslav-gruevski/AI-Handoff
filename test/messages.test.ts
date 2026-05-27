import { describe, expect, it } from 'vitest'

import { parseMainMessage, parseUiMessage } from '../src/shared/messages'

describe('parseUiMessage', () => {
  it('parses UI_READY', () => {
    expect(parseUiMessage({ type: 'UI_READY' })).toEqual({ type: 'UI_READY' })
    expect(parseUiMessage({ pluginMessage: { type: 'UI_READY' } })).toEqual({ type: 'UI_READY' })
    expect(parseUiMessage(['UI_READY'])).toEqual({ type: 'UI_READY' })
  })

  it('parses UI_LAYOUT', () => {
    expect(parseUiMessage({ type: 'UI_LAYOUT', phase: 'results' })).toEqual({
      type: 'UI_LAYOUT',
      phase: 'results'
    })
    expect(parseUiMessage(['UI_LAYOUT', { phase: 'idle' }])).toEqual({
      type: 'UI_LAYOUT',
      phase: 'idle'
    })
  })

  it('parses UI_RESIZE', () => {
    expect(parseUiMessage({ type: 'UI_RESIZE', width: 360, height: 700 })).toEqual({
      type: 'UI_RESIZE',
      width: 360,
      height: 700
    })
    expect(parseUiMessage(['UI_RESIZE', { width: 360, height: 680 }])).toEqual({
      type: 'UI_RESIZE',
      width: 360,
      height: 680
    })
  })

  it('parses create-figma-plugin emit tuples', () => {
    expect(
      parseUiMessage(['REQUEST_SPEC', { mode: 'screen', includeThumbnail: false }])
    ).toEqual({
      type: 'REQUEST_SPEC',
      runId: 0,
      mode: 'screen',
      includeThumbnail: false,
      dedupeColors: true,
      includeSectionSnapshots: true
    })
    expect(
      parseUiMessage(['SAVE_STORAGE_PREFS', { mode: 'design-system', includeThumbnail: true, dedupeColors: false }])
    ).toEqual({
      type: 'SAVE_STORAGE_PREFS',
      mode: 'design-system',
      includeThumbnail: true,
      dedupeColors: false
    })
    expect(parseUiMessage({ pluginMessage: ['CANCEL_REQUEST'] })).toEqual({ type: 'CANCEL_REQUEST' })
  })

  it('parses CANCEL_REQUEST', () => {
    expect(parseUiMessage({ type: 'CANCEL_REQUEST' })).toEqual({ type: 'CANCEL_REQUEST' })
  })

  it('parses REQUEST_SPEC with mode + includeThumbnail', () => {
    const parsed = parseUiMessage({
      type: 'REQUEST_SPEC',
      mode: 'screen',
      includeThumbnail: true
    })
    expect(parsed).toEqual({
      type: 'REQUEST_SPEC',
      runId: 0,
      mode: 'screen',
      includeThumbnail: true,
      dedupeColors: true,
      includeSectionSnapshots: true
    })
  })

  it('coerces unknown mode to screen', () => {
    const parsed = parseUiMessage({ type: 'REQUEST_SPEC', mode: 'whatever' }) as { mode: string }
    expect(parsed.mode).toBe('screen')
  })

  it('accepts design-system mode', () => {
    const parsed = parseUiMessage({ type: 'REQUEST_SPEC', mode: 'design-system' }) as { mode: string }
    expect(parsed.mode).toBe('design-system')
  })

  it('ignores unknown SAVE_STORAGE_PREFS fields', () => {
    const parsed = parseUiMessage({
      type: 'SAVE_STORAGE_PREFS',
      mode: 'design-system',
      includeThumbnail: false,
      bogus: 1
    })
    expect(parsed).toEqual({
      type: 'SAVE_STORAGE_PREFS',
      mode: 'design-system',
      includeThumbnail: false
    })
  })

  it('returns null for unrecognised payloads', () => {
    expect(parseUiMessage(null)).toBeNull()
    expect(parseUiMessage({ random: 1 })).toBeNull()
    expect(parseUiMessage({ type: 'UNKNOWN' })).toBeNull()
  })
})

describe('parseMainMessage', () => {
  it('parses SPEC_PROGRESS with runId', () => {
    expect(
      parseMainMessage({
        type: 'SPEC_PROGRESS',
        runId: 3,
        stage: 'walking-nodes',
        current: 1,
        total: 10,
        elapsedMs: 100
      })
    ).toEqual({
      type: 'SPEC_PROGRESS',
      runId: 3,
      stage: 'walking-nodes',
      current: 1,
      total: 10,
      elapsedMs: 100
    })
  })

  it('parses SPEC_RESULT when payload shape is valid', () => {
    const msg = parseMainMessage({
      type: 'SPEC_RESULT',
      runId: 1,
      payload: {
        markdown: '# x',
        suggestedFilename: 'SCREEN.md',
        images: [],
        meta: {
          mode: 'screen',
          fileName: 'F',
          pageName: 'P',
          generatedAt: '2026-01-01',
          nodes: [],
          elapsedMs: 0,
          warnings: [],
          tokenCounts: { colors: 0, typography: 0, spacing: 0, rounded: 0, components: 0 },
          thumbnailIncluded: false,
          sectionSnapshotCount: 0,
          isLargeLayout: false,
          annotationsCount: 0
        }
      }
    })
    expect(msg?.type).toBe('SPEC_RESULT')
    if (msg?.type === 'SPEC_RESULT') {
      expect(msg.runId).toBe(1)
      expect(msg.payload.markdown).toBe('# x')
    }
  })

  it('rejects SPEC_RESULT without markdown', () => {
    expect(parseMainMessage({ type: 'SPEC_RESULT', runId: 1, payload: {} })).toBeNull()
  })
})
