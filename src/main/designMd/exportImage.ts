/**
 * Raster export helpers for hero + section snapshots.
 */

import type { Budget } from '../limits'

export const IMAGE_LIMITS = {
  exportTimeoutMs: 15_000,
  heroInlineMaxBytes: 280 * 1024,
  heroMaxHeightPx: 2048,
  heroMaxWidthPx: 512,
  sectionMaxHeightPx: 1600,
  sectionMaxWidthPx: 512,
  sectionMaxBytes: 380 * 1024,
  sectionMaxCount: 12,
  packTotalMaxBytes: 3.5 * 1024 * 1024
} as const

export type ExportedImage = {
  mime: 'image/png' | 'image/jpeg'
  bytes: Uint8Array
  dataUri: string
  width: number
  height: number
}

export function isLargeLayout(width: number, height: number): boolean {
  return height > 3000 || width * height > 2_500_000
}

export function slugifySectionName(name: string): string {
  const s = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return (s || 'section').slice(0, 48)
}

export function nodeSize(node: SceneNode): { width: number; height: number } {
  const width = 'width' in node && typeof node.width === 'number' ? node.width : 0
  const height = 'height' in node && typeof node.height === 'number' ? node.height : 0
  return { width, height }
}

export function exportScaleFor(
  width: number,
  height: number,
  maxWidthPx: number,
  maxHeightPx: number
): number {
  if (width <= 0 || height <= 0) return 1
  return Math.min(1, maxWidthPx / width, maxHeightPx / height)
}

export async function exportNodeImage(
  node: SceneNode,
  budget: Budget,
  opts: {
    maxWidthPx: number
    maxHeightPx: number
    maxBytes: number
  }
): Promise<ExportedImage | null> {
  if (budget.shouldAbort()) return null
  if (!('exportAsync' in node)) return null

  const { width, height } = nodeSize(node)
  if (width <= 0 || height <= 0) return null

  let scale = exportScaleFor(width, height, opts.maxWidthPx, opts.maxHeightPx)
  if (scale <= 0) return null

  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      const png = await withTimeout(
        node.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: scale } }),
        IMAGE_LIMITS.exportTimeoutMs
      )
      if (png && png.byteLength <= opts.maxBytes) {
        return toResult(png, 'image/png', width * scale, height * scale)
      }

      const jpg = await withTimeout(
        node.exportAsync({ format: 'JPG', constraint: { type: 'SCALE', value: scale } }),
        IMAGE_LIMITS.exportTimeoutMs
      )
      if (jpg && jpg.byteLength <= opts.maxBytes) {
        return toResult(jpg, 'image/jpeg', width * scale, height * scale)
      }

      const smallest = png && jpg ? (png.byteLength < jpg.byteLength ? png : jpg) : png ?? jpg
      if (smallest && smallest.byteLength <= opts.maxBytes * 1.05) {
        const mime = smallest === jpg ? 'image/jpeg' : 'image/png'
        return toResult(smallest, mime, width * scale, height * scale)
      }

      scale *= 0.72
      if (scale < 0.08) break
    }
    budget.warn(`Image export failed for "${node.name}" (timeout or size limit).`)
    return null
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e)
    budget.warn(`Image export failed for "${node.name}" (${detail}).`)
    return null
  }
}

function toResult(bytes: Uint8Array, mime: 'image/png' | 'image/jpeg', width: number, height: number): ExportedImage {
  const b64 = base64FromBytes(bytes)
  return {
    mime,
    bytes,
    dataUri: `data:${mime};base64,${b64}`,
    width: Math.round(width),
    height: Math.round(height)
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms)
    promise
      .then((v) => {
        clearTimeout(timer)
        resolve(v)
      })
      .catch((e) => {
        clearTimeout(timer)
        reject(e)
      })
  })
}

export function base64FromBytes(bytes: Uint8Array): string {
  if (typeof figma?.base64Encode === 'function') {
    return figma.base64Encode(bytes)
  }
  const chunkSize = 0x8000
  let binary = ''
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length))
    binary += String.fromCharCode.apply(null, Array.from(chunk))
  }
  const g = globalThis as unknown as { btoa?: (s: string) => string }
  if (typeof g.btoa === 'function') return g.btoa(binary)
  return manualBase64(binary)
}

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

function manualBase64(binary: string): string {
  let out = ''
  let i = 0
  while (i < binary.length) {
    const a = binary.charCodeAt(i++)
    const b = i < binary.length ? binary.charCodeAt(i++) : NaN
    const c = i < binary.length ? binary.charCodeAt(i++) : NaN
    const e1 = a >> 2
    const e2 = ((a & 3) << 4) | (Number.isNaN(b) ? 0 : (b >> 4))
    const e3 = Number.isNaN(b) ? 64 : (((b & 15) << 2) | (Number.isNaN(c) ? 0 : (c >> 6)))
    const e4 = Number.isNaN(c) ? 64 : c & 63
    out +=
      B64_CHARS.charAt(e1) +
      B64_CHARS.charAt(e2) +
      (e3 === 64 ? '=' : B64_CHARS.charAt(e3)) +
      (e4 === 64 ? '=' : B64_CHARS.charAt(e4))
  }
  return out
}
