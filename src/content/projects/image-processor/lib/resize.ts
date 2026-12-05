import type { RgbaImage } from './types'

/**
 * Уменьшает изображение усреднением по пиксельным блокам (box filter).
 * Для превью и экспорта этого достаточно; апскейл не используется.
 */
export function resizeRgba(image: RgbaImage, width: number, height: number): RgbaImage {
  const targetWidth = Math.max(1, Math.round(width))
  const targetHeight = Math.max(1, Math.round(height))
  if (targetWidth === image.width && targetHeight === image.height) return image

  const out = new Uint8ClampedArray(targetWidth * targetHeight * 4)
  const scaleX = image.width / targetWidth
  const scaleY = image.height / targetHeight

  for (let y = 0; y < targetHeight; y += 1) {
    const y0 = Math.min(image.height - 1, Math.floor(y * scaleY))
    const y1 = Math.min(image.height, Math.max(y0 + 1, Math.ceil((y + 1) * scaleY)))
    for (let x = 0; x < targetWidth; x += 1) {
      const x0 = Math.min(image.width - 1, Math.floor(x * scaleX))
      const x1 = Math.min(image.width, Math.max(x0 + 1, Math.ceil((x + 1) * scaleX)))

      let r = 0
      let g = 0
      let b = 0
      let a = 0
      let count = 0
      for (let sy = y0; sy < y1; sy += 1) {
        for (let sx = x0; sx < x1; sx += 1) {
          const index = (sy * image.width + sx) * 4
          r += image.data[index] ?? 0
          g += image.data[index + 1] ?? 0
          b += image.data[index + 2] ?? 0
          a += image.data[index + 3] ?? 0
          count += 1
        }
      }

      const target = (y * targetWidth + x) * 4
      out[target] = r / count
      out[target + 1] = g / count
      out[target + 2] = b / count
      out[target + 3] = a / count
    }
  }

  return { width: targetWidth, height: targetHeight, data: out }
}

/** Nearest-neighbor апскейл: pixel scale должен оставаться пиксельным. */
export function scaleNearest(image: RgbaImage, scale: number): RgbaImage {
  const factor = Math.max(1, Math.round(scale))
  if (factor === 1) return image
  const width = image.width * factor
  const height = image.height * factor
  const out = new Uint8ClampedArray(width * height * 4)

  for (let y = 0; y < height; y += 1) {
    const sourceY = Math.floor(y / factor)
    for (let x = 0; x < width; x += 1) {
      const sourceX = Math.floor(x / factor)
      const source = (sourceY * image.width + sourceX) * 4
      const target = (y * width + x) * 4
      out[target] = image.data[source] ?? 0
      out[target + 1] = image.data[source + 1] ?? 0
      out[target + 2] = image.data[source + 2] ?? 0
      out[target + 3] = image.data[source + 3] ?? 0
    }
  }

  return { width, height, data: out }
}
