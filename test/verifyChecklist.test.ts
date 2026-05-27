import { describe, expect, it } from 'vitest'

import { buildVerifyChecklist } from '../src/main/designMd/verifyChecklist'
import type { DesignMdModel } from '../src/shared/designMd'

function model(overrides: Partial<DesignMdModel> = {}): DesignMdModel {
  return {
    fileName: 'F',
    pageName: 'P',
    generatedAt: 't',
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

describe('buildVerifyChecklist', () => {
  it('always emits the heading and a final reminder', () => {
    const lines = buildVerifyChecklist(model())
    expect(lines[0]).toBe('## Must match')
    expect(lines.join('\n')).toContain('Run the generated screens through the design system')
  })

  it('lists token sections when populated', () => {
    const lines = buildVerifyChecklist(
      model({
        colors: [{ name: 'primary', value: '#000', uses: 1, originalName: null }],
        components: [
          {
            name: 'Button',
            description: null,
            documentationLinks: [],
            uses: 3,
            variantAxes: [],
            props: {},
            isIcon: false,
            iconName: null
          }
        ]
      })
    )
    const text = lines.join('\n')
    expect(text).toContain('{colors.primary}')
    expect(text).toContain('{components.Button}')
  })

})
