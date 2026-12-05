import { clampInt } from './fit'
import { luminance } from './luma'
import type { Rgb, RgbaImage } from './types'

export const MIN_COLORS = 2
export const MAX_COLORS = 32

const SAMPLE_LIMIT = 20_000

export function clampColors(value: number): number {
  return clampInt(value, MIN_COLORS, MAX_COLORS)
}

/** Ровные серые уровни: при count = 2 это чистый ч/б. */
export function grayPalette(count: number): Rgb[] {
  const levels = clampColors(count)
  return Array.from({ length: levels }, (_, index) => {
    const value = Math.round((index * 255) / (levels - 1))
    return { r: value, g: value, b: value }
  })
}

function sampleColors(image: RgbaImage): Rgb[] {
  const total = image.width * image.height
  const stride = Math.max(1, Math.floor(total / SAMPLE_LIMIT))
  const colors: Rgb[] = []
  for (let pixel = 0; pixel < total; pixel += stride) {
    const index = pixel * 4
    colors.push({
      r: image.data[index] ?? 0,
      g: image.data[index + 1] ?? 0,
      b: image.data[index + 2] ?? 0,
    })
  }
  return colors
}

function channelValue(color: Rgb, channel: 0 | 1 | 2): number {
  if (channel === 0) return color.r
  if (channel === 1) return color.g
  return color.b
}

function widestChannel(colors: readonly Rgb[]): { channel: 0 | 1 | 2; range: number } {
  let bestChannel: 0 | 1 | 2 = 0
  let bestRange = -1

  for (const channel of [0, 1, 2] as const) {
    let min = 255
    let max = 0
    for (const color of colors) {
      const value = channelValue(color, channel)
      if (value < min) min = value
      if (value > max) max = value
    }
    const range = max - min
    if (range > bestRange) {
      bestRange = range
      bestChannel = channel
    }
  }

  return { channel: bestChannel, range: Math.max(0, bestRange) }
}

function averageColor(colors: readonly Rgb[]): Rgb {
  if (colors.length === 0) return { r: 0, g: 0, b: 0 }
  let r = 0
  let g = 0
  let b = 0
  for (const color of colors) {
    r += color.r
    g += color.g
    b += color.b
  }
  return {
    r: Math.round(r / colors.length),
    g: Math.round(g / colors.length),
    b: Math.round(b / colors.length),
  }
}

function splitBox(colors: readonly Rgb[]): [Rgb[], Rgb[]] | null {
  if (colors.length < 2) return null
  const { channel } = widestChannel(colors)
  const sorted = [...colors].sort((a, b) => {
    const primary = channelValue(a, channel) - channelValue(b, channel)
    if (primary !== 0) return primary
    return a.r - b.r || a.g - b.g || a.b - b.b
  })
  const middle = Math.floor(sorted.length / 2)
  const left = sorted.slice(0, middle)
  const right = sorted.slice(middle)
  if (left.length === 0 || right.length === 0) return null
  return [left, right]
}

/** Median cut: палитра из изображения ровно на count цветов (дубли при нехватке). */
export function medianCut(image: RgbaImage, count: number): Rgb[] {
  const target = clampColors(count)
  const sampled = sampleColors(image)
  if (sampled.length === 0) return grayPalette(target)

  let boxes: Rgb[][] = [sampled]
  while (boxes.length < target) {
    let bestIndex = -1
    let bestRange = 0
    for (let index = 0; index < boxes.length; index += 1) {
      const box = boxes[index]
      if (!box || box.length < 2) continue
      const range = widestChannel(box).range
      if (range > bestRange) {
        bestRange = range
        bestIndex = index
      }
    }
    if (bestIndex < 0) break
    const box = boxes[bestIndex]
    if (!box) break
    const halves = splitBox(box)
    if (!halves) break
    boxes = [...boxes.slice(0, bestIndex), halves[0], halves[1], ...boxes.slice(bestIndex + 1)]
  }

  const palette = boxes.map(averageColor)
  const fallback = palette[palette.length - 1] ?? { r: 0, g: 0, b: 0 }
  while (palette.length < target) palette.push({ ...fallback })
  return palette
}

export function buildPalette(image: RgbaImage, count: number, grayscale: boolean): Rgb[] {
  return grayscale ? grayPalette(count) : medianCut(image, count)
}

/** Кэш ближайшего цвета по 5-битному ключу: ошибка квантования незаметна. */
export function createColorMatcher(
  palette: readonly Rgb[],
): (r: number, g: number, b: number) => Rgb {
  const fallback: Rgb = palette[0] ?? { r: 0, g: 0, b: 0 }
  const cache = new Map<number, Rgb>()

  return (r, g, b) => {
    const red = Math.max(0, Math.min(255, Math.round(r)))
    const green = Math.max(0, Math.min(255, Math.round(g)))
    const blue = Math.max(0, Math.min(255, Math.round(b)))
    const key = ((red >> 3) << 10) | ((green >> 3) << 5) | (blue >> 3)
    const cached = cache.get(key)
    if (cached) return cached

    let best = fallback
    let bestDistance = Number.POSITIVE_INFINITY
    for (const color of palette) {
      const dr = red - color.r
      const dg = green - color.g
      const db = blue - color.b
      const distance = dr * dr + dg * dg + db * db
      if (distance < bestDistance) {
        bestDistance = distance
        best = color
      }
    }
    cache.set(key, best)
    return best
  }
}

/** Для ч/б палитры: luma → ближайший серый уровень, LUT на 256 значений. */
export function createGrayMatcher(levels: readonly Rgb[]): (value: number) => Rgb {
  const fallback = levels[0] ?? { r: 0, g: 0, b: 0 }
  const lut = new Uint8Array(256)
  for (let value = 0; value < 256; value += 1) {
    let bestIndex = 0
    let bestDistance = Number.POSITIVE_INFINITY
    for (let index = 0; index < levels.length; index += 1) {
      const level = levels[index]
      if (!level) continue
      const distance = Math.abs(value - luminance(level.r, level.g, level.b))
      if (distance < bestDistance) {
        bestDistance = distance
        bestIndex = index
      }
    }
    lut[value] = bestIndex
  }

  return (value) => {
    const index = Math.max(0, Math.min(255, Math.round(value)))
    return levels[lut[index] ?? 0] ?? fallback
  }
}
