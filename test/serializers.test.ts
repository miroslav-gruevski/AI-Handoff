import { describe, expect, it } from 'vitest'

import type { DesignMdModel } from '../src/shared/designMd'
import { serializeDesignMd } from '../src/main/designMd/serializeDesignMd'
import { serializeScreenMd } from '../src/main/designMd/serializeScreenMd'

function emptyModel(overrides: Partial<DesignMdModel> = {}): DesignMdModel {
  return {
    fileName: 'Acme',
    pageName: 'Home',
    generatedAt: '2026-05-18T00:00:00.000Z',
    thumbnailDataUri: null,
    colors: [],
    typography: [],
    spacing: [],
    rounded: [],
    shadows: [],
    components: [],
    figmaCatalog: null,
    screens: [],
    nodes: new Map(),
    ...overrides
  }
}

describe('serializeDesignMd', () => {
  it('emits YAML front-matter and a body for an empty model', () => {
    const md = serializeDesignMd(emptyModel(), { warnings: [] })
    expect(md.startsWith('---')).toBe(true)
    expect(md).toContain('handoff_schema: design-md/0.2')
    expect(md).not.toContain('version: alpha')
    expect(md).not.toContain('tokens:')
    expect(md).toContain('# Acme')
    expect(md).toContain('## Overview')
    expect(md).not.toContain('## Elevation')
    expect(md).toContain("## Do's and Don'ts")
    expect(md).toContain('## Must match')
  })

  it('lists pages scanned in overview when provided', () => {
    const md = serializeDesignMd(emptyModel(), { warnings: [], pagesScanned: 12 })
    expect(md).toContain('Pages scanned: **12**')
  })

  it('includes Figma file tokens section when catalog is present', () => {
    const md = serializeDesignMd(
      emptyModel({
        figmaCatalog: {
          variables: [
            {
              collection: 'Primitives',
              name: 'color/brand/primary',
              type: 'COLOR',
              value: '#112233',
              scopes: 'ALL_FILLS'
            }
          ],
          paintStyles: [{ name: 'Surface/Default', kind: 'PAINT', summary: '#FFFFFF' }],
          textStyles: [{ name: 'Body/Regular', kind: 'TEXT', summary: 'Inter Regular · 16px · w400' }],
          truncated: false
        }
      }),
      { warnings: [] }
    )
    expect(md).toContain('## Figma file tokens')
    expect(md).toContain('#### Primitives')
    expect(md).toContain('color/brand/primary')
    expect(md).toContain('### Color styles')
    expect(md).toContain('Surface/Default')
    expect(md).toContain('### Text styles')
  })

  it('includes colors and typography sections when present', () => {
    const md = serializeDesignMd(
      emptyModel({
        colors: [{ name: 'primary', value: '#112233', uses: 2, originalName: null }],
        typography: [
          {
            name: 'body-md',
            fontFamily: 'Inter',
            fontStyle: 'Regular',
            fontWeight: 400,
            fontSize: 14,
            lineHeight: { unit: 'AUTO', value: null },
            letterSpacing: null,
            textCase: null,
            textDecoration: null,
            originalName: null,
            uses: 5
          }
        ]
      }),
      { warnings: ['Stopped at page 3 of 8 because the budget ran out.'] }
    )
    expect(md).toContain('## Colors')
    expect(md).toContain('`{colors.primary}`')
    expect(md).toContain('## Typography')
    expect(md).toContain('body-md')
    expect(md).toContain('## Generator notes')
    expect(md).toContain('Stopped at page 3 of 8')
  })

  it('omits em dashes', () => {
    const md = serializeDesignMd(emptyModel(), { warnings: [] })
    expect(md.includes('—')).toBe(false)
  })
})

describe('serializeScreenMd', () => {
  const model = emptyModel({
    screens: [
      {
        stableId: 'sid-1',
        figmaId: '1:1',
        name: 'Reports',
        pageName: 'Home',
        width: 1440,
        height: 900,
        device: 'desktop',
        rootNodeStableId: 'sid-1'
      }
    ],
    nodes: new Map([
      [
        'sid-1',
        {
          stableId: 'sid-1',
          figmaId: '1:1',
          name: 'Reports',
          type: 'FRAME',
          depth: 0,
          pattern: 'section',
          layout: 'VERTICAL',
          sizing: { horizontal: 'FIXED', vertical: 'FIXED' },
          paddingTop: 24,
          paddingRight: 24,
          paddingBottom: 24,
          paddingLeft: 24,
          gap: 16,
          width: 1440,
          height: 900,
          backgroundColor: 'surface',
          children: []
        }
      ]
    ]),
    colors: [{ name: 'surface', value: '#FFFFFF', uses: 1, originalName: null }]
  })

  it('emits SCREEN.md with hierarchy + token block', () => {
    const md = serializeScreenMd(model, { warnings: [] })
    expect(md).toContain('generator:')
    expect(md).toContain('handoff_schema: design-md/0.2')
    expect(md).not.toContain('version: alpha')
    expect(md).toContain('  surface: "#FFFFFF"')
    expect(md).toContain('# Reports')
    expect(md).toContain('## Screen hierarchy')
    expect(md).toContain('Reports')
    expect(md).toContain('surface')
    expect(md.endsWith('\n')).toBe(true)
  })

  it('renders a thumbnail when present', () => {
    const md = serializeScreenMd(
      { ...model, thumbnailDataUri: 'data:image/png;base64,XYZ' },
      { warnings: [] }
    )
    expect(md).toContain('data:image/png;base64,XYZ')
  })

  it('keeps microcopy free of em dashes', () => {
    const md = serializeScreenMd(model, { warnings: [] })
    expect(md.includes('—')).toBe(false)
  })

  it('includes visual map when pack images exist', () => {
    const md = serializeScreenMd(model, {
      warnings: [],
      images: [
        {
          id: '1:2',
          name: 'Header',
          slug: 'header',
          fileName: 'section-header.png',
          mime: 'image/png',
          base64: 'abc',
          width: 400,
          height: 80,
          y: 0,
          role: 'section'
        }
      ]
    })
    expect(md).not.toContain('## Using this handoff')
    expect(md).toContain('README.md')
    expect(md).toContain('assets/')
    expect(md).toContain('## Visual map')
    expect(md.indexOf('## Screen hierarchy')).toBeLessThan(md.indexOf('## Visual map'))
  })
})
