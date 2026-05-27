import { describe, expect, it } from 'vitest'

import { copy } from '../src/ui/copy'

function walkStrings(obj: unknown, out: string[] = []): string[] {
  if (typeof obj === 'string') out.push(obj)
  else if (typeof obj === 'function') out.push(String(obj))
  else if (obj && typeof obj === 'object') {
    for (const v of Object.values(obj)) walkStrings(v, out)
  }
  return out
}

const FILLER_RE = /\b(seamless|leverage|leveraging|comprehensive|ensure|robust|utiliz(e|ing))\b/i
const EM_DASH = '—'

describe('UI copy', () => {
  const strings = walkStrings(copy)

  it('avoids em dashes', () => {
    for (const s of strings) {
      expect(s.includes(EM_DASH), `em dash in: ${s}`).toBe(false)
    }
  })

  it('avoids hyped filler words', () => {
    for (const s of strings) {
      expect(FILLER_RE.test(s), `filler in: ${s}`).toBe(false)
    }
  })

  it('exports labels for both scope modes', () => {
    expect(copy.scope.screen).toBeTruthy()
    expect(copy.scope.document).toBeTruthy()
    expect(copy.primary.screenIdle).toBeTruthy()
    expect(copy.primary.documentIdle).toBeTruthy()
  })

  it('chips helpers return human strings', () => {
    expect(copy.chips.colors(3)).toBe('3 colors')
  })
})
