import { execSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'

import type { SpecImageFile } from '../src/shared/specImages'
import {
  HANDOFF_GENERATOR,
  HANDOFF_PACK_VERSION,
  buildHandoffJson,
  buildVisualPackEntries,
  buildVisualPackReadme,
  buildZip
} from '../src/ui/assetPack'

function readUint32LE(buf: Uint8Array, offset: number): number {
  return buf[offset] | (buf[offset + 1] << 8) | (buf[offset + 2] << 16) | (buf[offset + 3] << 24)
}

const sampleImage: SpecImageFile = {
  id: '1:2',
  name: 'Header',
  slug: 'header',
  fileName: 'section-header.png',
  mime: 'image/png',
  base64: 'iVBORw0KGgo=',
  width: 400,
  height: 80,
  y: 0,
  role: 'section'
}

describe('buildZip', () => {
  it('starts with local file header signature', () => {
    const zip = buildZip([
      { path: 'SCREEN.md', data: new TextEncoder().encode('# hello') },
      { path: 'handoff.json', data: new TextEncoder().encode('{}') }
    ])
    expect(readUint32LE(zip, 0)).toBe(0x04034b50)
  })

  it('ends with central directory end record', () => {
    const zip = buildZip([{ path: 'a.txt', data: new Uint8Array([1, 2, 3]) }])
    const sig = readUint32LE(zip, zip.length - 22)
    expect(sig).toBe(0x06054b50)
  })

  it('embeds file contents in order', () => {
    const md = '# SCREEN'
    const zip = buildZip([{ path: 'SCREEN.md', data: new TextEncoder().encode(md) }])
    const text = new TextDecoder().decode(zip)
    expect(text).toContain('# SCREEN')
  })

  it('parses as a valid zip archive', async () => {
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
    const zip = buildZip([
      { path: 'SCREEN.md', data: new TextEncoder().encode('# hello') },
      { path: 'handoff.json', data: new TextEncoder().encode('{"images":[]}') },
      { path: 'assets/hero.png', data: png }
    ])
    const loaded = await JSZip.loadAsync(zip)
    const names = Object.keys(loaded.files).filter((n) => !n.endsWith('/'))
    expect(names).toContain('SCREEN.md')
    expect(names).toContain('assets/hero.png')
    expect(await loaded.file('SCREEN.md')?.async('string')).toBe('# hello')
  })

  it('extracts with system unzip', () => {
    const zip = buildZip([
      { path: 'SCREEN.md', data: new TextEncoder().encode('# ok') },
      { path: 'handoff.json', data: new TextEncoder().encode('{}') }
    ])
    const path = join(tmpdir(), 'ai-handoff-pack-test.zip')
    writeFileSync(path, zip)
    execSync(`unzip -t ${JSON.stringify(path)}`, { stdio: 'pipe' })
  })
})

describe('visual pack layout', () => {
  it('README mentions the spec filename and asset layout', () => {
    const readme = buildVisualPackReadme('SCREEN.md')
    expect(readme).toContain('SCREEN.md')
    expect(readme).toContain('handoff.json')
    expect(readme).toContain('assets/')
    expect(readme).toContain('Unzip')
  })

  it('handoff.json includes version, spec path, and image paths', () => {
    const json = buildHandoffJson('SCREEN.md', [sampleImage], '2026-05-19T12:00:00.000Z')
    expect(json.version).toBe(HANDOFF_PACK_VERSION)
    expect(json.generator).toBe(HANDOFF_GENERATOR)
    expect(json.spec).toBe('SCREEN.md')
    expect(json.generatedAt).toBe('2026-05-19T12:00:00.000Z')
    expect(json.images[0]).toMatchObject({
      id: '1:2',
      name: 'Header',
      path: 'assets/section-header.png',
      role: 'section',
      width: 400,
      height: 80,
      y: 0
    })
  })

  it('buildVisualPackEntries includes README, spec, handoff, and assets', async () => {
    const entries = buildVisualPackEntries('# Screen', 'SCREEN.md', [sampleImage], '2026-05-19T12:00:00.000Z')
    const paths = entries.map((e) => e.path)
    expect(paths).toContain('README.md')
    expect(paths).toContain('SCREEN.md')
    expect(paths).toContain('handoff.json')
    expect(paths).toContain('assets/section-header.png')
    expect(paths).not.toContain('assets/manifest.json')

    const zip = buildZip(entries)
    const loaded = await JSZip.loadAsync(zip)
    const handoff = JSON.parse((await loaded.file('handoff.json')?.async('string')) ?? '{}')
    expect(handoff.spec).toBe('SCREEN.md')
    expect(handoff.images).toHaveLength(1)
    expect(await loaded.file('README.md')?.async('string')).toContain('SCREEN.md')
  })
})
