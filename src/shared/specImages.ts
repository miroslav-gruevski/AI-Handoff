/** Raster asset passed from main thread to UI for ZIP download. */
export type SpecImageFile = {
  id: string
  name: string
  slug: string
  fileName: string
  mime: 'image/png' | 'image/jpeg'
  /** Raw base64 without data-URI prefix. */
  base64: string
  width: number
  height: number
  y: number
  role: 'hero' | 'section'
}

export type VisualMapRow = {
  name: string
  assetPath: string
  y: number
}
