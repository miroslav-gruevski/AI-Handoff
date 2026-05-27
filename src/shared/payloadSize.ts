import type { SpecImageFile } from './specImages'
import type { SpecPayload } from './specPayload'
import { utf8ByteLength } from './utf8'

/** Conservative cap for figma.ui.postMessage (structured clone). */
export const POST_MESSAGE_MAX_BYTES = 2 * 1024 * 1024

const DATA_URI_RE = /!\[[^\]]*\]\(data:image\/[^)]+\)/g

export function estimatePayloadBytes(payload: SpecPayload): number {
  let bytes = utf8ByteLength(payload.markdown) + utf8ByteLength(payload.suggestedFilename) + 4096
  for (const img of payload.images) {
    bytes += img.base64.length + img.fileName.length + img.name.length + 128
  }
  return bytes
}

export function stripInlineDataUris(markdown: string): string {
  if (!DATA_URI_RE.test(markdown)) return markdown
  DATA_URI_RE.lastIndex = 0
  return markdown.replace(
    DATA_URI_RE,
    '![Overview image omitted — payload too large for plugin transfer. Use a smaller frame or disable overview image.]'
  )
}

export type PreparePayloadResult = {
  payload: SpecPayload
  stripped: boolean
}

/** Shrink payload for UI transfer when postMessage would exceed limits. */
export function preparePayloadForTransport(payload: SpecPayload): PreparePayloadResult {
  if (estimatePayloadBytes(payload) <= POST_MESSAGE_MAX_BYTES) {
    return { payload, stripped: false }
  }

  const warning =
    'Visual pack images were omitted from the plugin transfer (size limit). Copy markdown still works; disable section previews or use a smaller frame to download a ZIP.'

  const warnings = payload.meta.warnings.includes(warning)
    ? payload.meta.warnings
    : [...payload.meta.warnings, warning]

  const markdown = stripInlineDataUris(payload.markdown)

  const next: SpecPayload = {
    ...payload,
    markdown,
    images: [] as SpecImageFile[],
    meta: {
      ...payload.meta,
      warnings,
      imagesStrippedForTransport: true,
      thumbnailIncluded: false,
      sectionSnapshotCount: 0
    }
  }

  if (estimatePayloadBytes(next) > POST_MESSAGE_MAX_BYTES) {
    const hardWarning =
      'Spec markdown is very large and could not be sent to the panel. Narrow the selection or turn off overview image.'
    const hardWarnings = next.meta.warnings.includes(hardWarning)
      ? next.meta.warnings
      : [...next.meta.warnings, hardWarning]
    return {
      payload: {
        ...next,
        meta: { ...next.meta, warnings: hardWarnings }
      },
      stripped: true
    }
  }

  return { payload: next, stripped: true }
}
