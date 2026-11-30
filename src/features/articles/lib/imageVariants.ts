export interface ImageVariant {
  fileName: string
  width: number
}

const RASTER_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'avif'])
const VARIANT_RE = /^(.*)-([0-9]+)w[.]([a-z0-9]+)$/i

/** Разбирает имя варианта: photo-640w.webp → { stem: photo, width: 640, ext: webp }. */
export function parseVariantName(
  fileName: string,
): { stem: string; width: number; ext: string } | null {
  const match = VARIANT_RE.exec(fileName)
  if (!match) return null
  const stem = match[1]
  const width = Number(match[2])
  const ext = match[3]
  if (!stem || !ext || !Number.isInteger(width) || width <= 0) return null
  const normalized = ext.toLowerCase()
  if (!RASTER_EXTENSIONS.has(normalized)) return null
  return { stem, width, ext: normalized }
}

/** Варианты конкретного файла, отсортированные по ширине. */
export function findVariants(files: readonly string[], fileName: string): ImageVariant[] {
  const dot = fileName.lastIndexOf('.')
  if (dot <= 0) return []
  const stem = fileName.slice(0, dot)
  const ext = fileName.slice(dot + 1).toLowerCase()
  if (!RASTER_EXTENSIONS.has(ext)) return []
  const variants: ImageVariant[] = []
  for (const file of files) {
    const parsed = parseVariantName(file)
    if (!parsed || parsed.stem !== stem || parsed.ext !== ext) continue
    variants.push({ fileName: file, width: parsed.width })
  }
  return variants.sort((a, b) => a.width - b.width)
}
