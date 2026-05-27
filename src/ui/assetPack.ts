import type { SpecImageFile } from '../shared/specImages'

export const HANDOFF_PACK_VERSION = 1
export const HANDOFF_GENERATOR = 'AI Handoff'

export type ZipEntry = { path: string; data: Uint8Array }

export type HandoffPackImage = {
  id: string
  name: string
  path: string
  role: SpecImageFile['role']
  width: number
  height: number
  y: number
}

export type HandoffPackJson = {
  version: number
  generator: string
  spec: string
  generatedAt: string
  images: HandoffPackImage[]
}

/** Build a store-only ZIP (no compression) for browser download. */
export function buildZip(entries: ZipEntry[]): Uint8Array {
  const locals: Uint8Array[] = []
  const central: Uint8Array[] = []
  let offset = 0

  for (const entry of entries) {
    const pathBytes = new TextEncoder().encode(entry.path)
    const local = makeLocalHeader(pathBytes, entry.data)
    locals.push(local)
    central.push(makeCentralHeader(pathBytes, entry.data, offset))
    offset += local.length
  }

  const centralStart = offset
  let centralSize = 0
  for (const c of central) centralSize += c.length
  const end = makeEndRecord(entries.length, centralSize, centralStart)
  const total = offset + centralSize + end.length
  const out = new Uint8Array(total)
  let pos = 0
  for (const l of locals) {
    out.set(l, pos)
    pos += l.length
  }
  for (const c of central) {
    out.set(c, pos)
    pos += c.length
  }
  out.set(end, pos)
  return out
}

export function buildVisualPackReadme(mdFilename: string): string {
  return [
    '# Visual pack',
    '',
    'Screen handoff from AI Handoff (Figma). Use this folder as a unit in your project.',
    '',
    '## Folder layout',
    '',
    '```',
    `${mdFilename}`,
    'handoff.json',
    'assets/',
    '  hero.png',
    '  section-….png',
    '```',
    '',
    '## Steps',
    '',
    '1. Unzip this archive into your repo (for example `docs/handoff/my-screen/`).',
    `2. Keep **${mdFilename}** and **assets/** together. Paths like \`assets/section-header.png\` are relative to the markdown file.`,
    '3. Open the spec in your editor or attach this whole folder to a coding agent.',
    '',
    '## Files',
    '',
    `- **${mdFilename}** — tokens, hierarchy, visual map`,
    '- **assets/** — PNG/JPG previews referenced in the spec',
    '- **handoff.json** — image list for tools (optional)',
    '',
    'Copying markdown alone works for tokens and hierarchy. Section previews need the **assets/** folder from this ZIP.',
    '',
    'Generated with AI Handoff.',
    ''
  ].join('\n')
}

export function buildHandoffJson(mdFilename: string, images: SpecImageFile[], generatedAt: string): HandoffPackJson {
  return {
    version: HANDOFF_PACK_VERSION,
    generator: HANDOFF_GENERATOR,
    spec: mdFilename,
    generatedAt,
    images: images.map((img) => ({
      id: img.id,
      name: img.name,
      path: `assets/${img.fileName}`,
      role: img.role,
      width: img.width,
      height: img.height,
      y: img.y
    }))
  }
}

export function buildVisualPackEntries(
  markdown: string,
  mdFilename: string,
  images: SpecImageFile[],
  generatedAt = new Date().toISOString()
): ZipEntry[] {
  const enc = new TextEncoder()
  const entries: ZipEntry[] = [
    { path: 'README.md', data: enc.encode(buildVisualPackReadme(mdFilename)) },
    { path: mdFilename, data: enc.encode(markdown) },
    {
      path: 'handoff.json',
      data: enc.encode(JSON.stringify(buildHandoffJson(mdFilename, images, generatedAt), null, 2))
    }
  ]
  for (const img of images) {
    entries.push({
      path: `assets/${img.fileName}`,
      data: base64ToBytes(img.base64)
    })
  }
  return entries
}

export function downloadVisualPack(markdown: string, mdFilename: string, images: SpecImageFile[]): void {
  const zip = buildZip(buildVisualPackEntries(markdown, mdFilename, images))
  const blob = new Blob([zip], { type: 'application/zip' })
  const url = URL.createObjectURL(blob)
  const base = mdFilename.replace(/\.md$/i, '') || 'SCREEN'
  const a = document.createElement('a')
  a.href = url
  a.download = `${base}-visual-pack.zip`
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

function base64ToBytes(b64: string): Uint8Array {
  const raw = b64.replace(/^data:[^;]+;base64,/, '').replace(/\s/g, '')
  const binary = atob(raw)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

function makeLocalHeader(pathBytes: Uint8Array, data: Uint8Array): Uint8Array {
  const header = new Uint8Array(30 + pathBytes.length)
  const view = new DataView(header.buffer)
  view.setUint32(0, 0x04034b50, true)
  view.setUint16(4, 20, true)
  view.setUint16(6, 0, true)
  view.setUint16(8, 0, true)
  view.setUint16(10, 0, true)
  view.setUint16(12, 0, true)
  view.setUint32(14, crc32(data), true)
  view.setUint32(18, data.length, true)
  view.setUint32(22, data.length, true)
  view.setUint16(26, pathBytes.length, true)
  view.setUint16(28, 0, true)
  header.set(pathBytes, 30)
  const out = new Uint8Array(header.length + data.length)
  out.set(header, 0)
  out.set(data, header.length)
  return out
}

function makeCentralHeader(pathBytes: Uint8Array, data: Uint8Array, offset: number): Uint8Array {
  const header = new Uint8Array(46 + pathBytes.length)
  const view = new DataView(header.buffer)
  view.setUint32(0, 0x02014b50, true)
  view.setUint16(4, 20, true)
  view.setUint16(6, 20, true)
  view.setUint16(8, 0, true)
  view.setUint16(10, 0, true)
  view.setUint16(12, 0, true)
  view.setUint16(14, 0, true)
  view.setUint32(16, crc32(data), true)
  view.setUint32(20, data.length, true)
  view.setUint32(24, data.length, true)
  view.setUint16(28, pathBytes.length, true)
  view.setUint16(30, 0, true)
  view.setUint16(32, 0, true)
  view.setUint16(34, 0, true)
  view.setUint16(36, 0, true)
  view.setUint32(38, 0, true)
  view.setUint32(42, offset, true)
  header.set(pathBytes, 46)
  return header
}

function makeEndRecord(count: number, centralSize: number, centralStart: number): Uint8Array {
  const end = new Uint8Array(22)
  const view = new DataView(end.buffer)
  view.setUint32(0, 0x06054b50, true)
  view.setUint16(4, 0, true)
  view.setUint16(6, 0, true)
  view.setUint16(8, count, true)
  view.setUint16(10, count, true)
  view.setUint32(12, centralSize, true)
  view.setUint32(16, centralStart, true)
  view.setUint16(20, 0, true)
  return end
}

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff
  for (let i = 0; i < data.length; i++) {
    crc ^= data[i]
    for (let j = 0; j < 8; j++) {
      const mask = -(crc & 1)
      crc = (crc >>> 1) ^ (0xedb88320 & mask)
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}
