function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null
}

export function unwrapPluginMessage(raw: unknown): unknown {
  if (!isRecord(raw)) return raw
  if (raw.pluginMessage !== undefined) return raw.pluginMessage
  return raw
}
