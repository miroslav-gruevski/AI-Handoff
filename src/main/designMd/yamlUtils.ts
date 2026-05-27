export function yamlKey(name: string): string {
  if (/^[A-Za-z0-9_-]+$/.test(name)) return name
  return yamlString(name)
}

export function yamlString(value: string): string {
  if (value === '') return '""'
  const escaped = value.replace(/"/g, '\\"')
  return `"${escaped}"`
}

export function tokenRef(group: string, name: string): string {
  return `{${group}.${name}}`
}

export function ensureTrailingNewline(s: string): string {
  return s.endsWith('\n') ? s : `${s}\n`
}
