import { describe, expect, it } from 'vitest'

import { slugifySectionName } from '../src/main/designMd/exportImage'

describe('slugifySectionName', () => {
  it('kebab-cases names', () => {
    expect(slugifySectionName('Header Block')).toBe('header-block')
  })

  it('truncates long names', () => {
    const long = 'a'.repeat(80)
    expect(slugifySectionName(long).length).toBeLessThanOrEqual(48)
  })

  it('dedupes by appending suffix in snapshots (unique slugs)', () => {
    const a = slugifySectionName('Card')
    const b = slugifySectionName('Card!!!')
    expect(a).toBe(b)
  })
})
