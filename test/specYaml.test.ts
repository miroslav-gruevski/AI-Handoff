import { describe, expect, it } from 'vitest'

import type { DesignMdModel } from '../src/shared/designMd'
import { appendSpecFrontMatter } from '../src/main/designMd/specYaml'

function miniModel(): DesignMdModel {
  return {
    fileName: 'Acme',
    pageName: 'Home',
    generatedAt: '2026-05-18T00:00:00.000Z',
    thumbnailDataUri: null,
    colors: [{ name: 'primary', value: '#112233', uses: 1, originalName: 'color/brand' }],
    typography: [
      {
        name: 'body-md',
        fontFamily: 'Inter',
        fontStyle: 'Regular',
        fontWeight: 400,
        fontSize: 14,
        lineHeight: { unit: 'PIXELS', value: 20 },
        letterSpacing: null,
        textCase: null,
        textDecoration: null,
        originalName: null,
        uses: 1
      }
    ],
    spacing: [{ name: 'md', value: 16, uses: 2 }],
    rounded: [{ name: 'sm', value: 4, uses: 1 }],
    shadows: [],
    components: [
      {
        name: 'button-primary',
        description: null,
        documentationLinks: [],
        uses: 3,
        variantAxes: [],
        props: {
          backgroundColor: '{colors.primary}',
          typography: '{typography.body-md}',
          rounded: '{rounded.sm}',
          padding: '12px'
        },
        isIcon: false,
        iconName: null
      }
    ],
    figmaCatalog: null,
    screens: [],
    nodes: new Map()
  }
}

describe('spec YAML front matter', () => {
  it('emits schema metadata and top-level spec tokens', () => {
    const lines: string[] = []
    appendSpecFrontMatter(lines, miniModel(), { docKind: 'DESIGN.md' })
    const yaml = lines.join('\n')
    expect(yaml).toContain('handoff_schema: design-md/0.2')
    expect(yaml).toContain('generator:')
    expect(yaml).toContain('generated_at:')
    expect(yaml).not.toContain('version: alpha')
    expect(yaml).not.toContain('# DESIGN.md')
    expect(yaml).toContain('colors:')
    expect(yaml).toContain('  primary: "#112233"')
    expect(yaml).not.toContain('tokens:')
    expect(yaml).toContain('typography:')
    expect(yaml).toContain('fontSize: 14px')
    expect(yaml).toContain('spacing:')
    expect(yaml).toContain('  md: 16px')
    expect(yaml).toContain('rounded:')
    expect(yaml).toContain('components:')
    expect(yaml).toContain('button-primary:')
    expect(yaml).toContain('backgroundColor: {colors.primary}')
  })

  it('adds screen dimensions without duplicating screen name field', () => {
    const lines: string[] = []
    appendSpecFrontMatter(lines, miniModel(), {
      docKind: 'SCREEN.md',
      screen: {
        name: 'Checkout',
        pageName: 'Home',
        device: 'desktop',
        width: 1440,
        height: 900
      }
    })
    const yaml = lines.join('\n')
    expect(yaml).toContain('name: "Checkout"')
    expect(yaml).toContain('file: "Acme"')
    expect(yaml).toContain('device: desktop')
    expect(yaml).not.toMatch(/^screen:/m)
  })
})
