import { describe, expect, it } from 'vitest'

import type { SpecPayload } from '../src/shared/specPayload'
import {
  estimatePayloadBytes,
  POST_MESSAGE_MAX_BYTES,
  preparePayloadForTransport,
  stripInlineDataUris
} from '../src/shared/payloadSize'

function minimalPayload(markdown: string, base64 = ''): SpecPayload {
  return {
    markdown,
    suggestedFilename: 'SCREEN.md',
    images: base64
      ? [
          {
            id: '1:1',
            name: 'Hero',
            slug: 'hero',
            fileName: 'hero.png',
            mime: 'image/png',
            base64,
            width: 100,
            height: 100,
            y: 0,
            role: 'hero'
          }
        ]
      : [],
    meta: {
      mode: 'screen',
      fileName: 'File',
      pageName: 'Page',
      generatedAt: '2026-01-01T00:00:00.000Z',
      nodes: [],
      elapsedMs: 1,
      warnings: [],
      tokenCounts: { colors: 0, typography: 0, spacing: 0, rounded: 0, components: 0 },
      thumbnailIncluded: false,
      sectionSnapshotCount: 0,
      isLargeLayout: false,
      annotationsCount: 0
    }
  }
}

describe('payloadSize', () => {
  it('estimates markdown and image base64', () => {
    const p = minimalPayload('# hello', 'a'.repeat(1000))
    expect(estimatePayloadBytes(p)).toBeGreaterThan(1000)
  })

  it('strips inline data URIs from markdown', () => {
    const md = '![x](data:image/png;base64,abc123)'
    expect(stripInlineDataUris(md)).not.toContain('data:image')
  })

  it('strips images when over postMessage cap', () => {
    const huge = 'x'.repeat(POST_MESSAGE_MAX_BYTES)
    const { payload, stripped } = preparePayloadForTransport(minimalPayload('# spec', huge))
    expect(stripped).toBe(true)
    expect(payload.images).toHaveLength(0)
    expect(payload.meta.imagesStrippedForTransport).toBe(true)
    expect(payload.meta.warnings.some((w) => w.includes('omitted'))).toBe(true)
  })

  it('leaves small payloads unchanged', () => {
    const p = minimalPayload('# small spec')
    const { payload, stripped } = preparePayloadForTransport(p)
    expect(stripped).toBe(false)
    expect(payload.markdown).toBe('# small spec')
  })
})
