import { createToneLut, luminance } from './luma'
import { createColorMatcher, createGrayMatcher } from './palette'
import type { DitherAlgorithm, Rgb, RgbaImage } from './types'

interface DiffusionStep {
  readonly dx: number
  readonly dy: number
  readonly weight: number
}

const FLOYD_STEINBERG: readonly DiffusionStep[] = [
  { dx: 1, dy: 0, weight: 7 / 16 },
  { dx: -1, dy: 1, weight: 3 / 16 },
  { dx: 0, dy: 1, weight: 5 / 16 },
  { dx: 1, dy: 1, weight: 1 / 16 },
]

const ATKINSON: readonly DiffusionStep[] = [
  { dx: 1, dy: 0, weight: 1 / 8 },
  { dx: 2, dy: 0, weight: 1 / 8 },
  { dx: -1, dy: 1, weight: 1 / 8 },
  { dx: 0, dy: 1, weight: 1 / 8 },
  { dx: 1, dy: 1, weight: 1 / 8 },
  { dx: 0, dy: 2, weight: 1 / 8 },
]

const JARVIS: readonly DiffusionStep[] = [
  { dx: 1, dy: 0, weight: 7 / 48 },
  { dx: 2, dy: 0, weight: 5 / 48 },
  { dx: -2, dy: 1, weight: 3 / 48 },
  { dx: -1, dy: 1, weight: 5 / 48 },
  { dx: 0, dy: 1, weight: 7 / 48 },
  { dx: 1, dy: 1, weight: 5 / 48 },
  { dx: 2, dy: 1, weight: 3 / 48 },
  { dx: -2, dy: 2, weight: 1 / 48 },
  { dx: -1, dy: 2, weight: 3 / 48 },
  { dx: 0, dy: 2, weight: 5 / 48 },
  { dx: 1, dy: 2, weight: 3 / 48 },
  { dx: 2, dy: 2, weight: 1 / 48 },
]

const STUCKI: readonly DiffusionStep[] = [
  { dx: 1, dy: 0, weight: 8 / 42 },
  { dx: 2, dy: 0, weight: 4 / 42 },
  { dx: -2, dy: 1, weight: 2 / 42 },
  { dx: -1, dy: 1, weight: 4 / 42 },
  { dx: 0, dy: 1, weight: 8 / 42 },
  { dx: 1, dy: 1, weight: 4 / 42 },
  { dx: 2, dy: 1, weight: 2 / 42 },
  { dx: -2, dy: 2, weight: 1 / 42 },
  { dx: -1, dy: 2, weight: 2 / 42 },
  { dx: 0, dy: 2, weight: 4 / 42 },
  { dx: 1, dy: 2, weight: 2 / 42 },
  { dx: 2, dy: 2, weight: 1 / 42 },
]

const SIERRA_LITE: readonly DiffusionStep[] = [
  { dx: 1, dy: 0, weight: 2 / 4 },
  { dx: -1, dy: 1, weight: 1 / 4 },
  { dx: 0, dy: 1, weight: 1 / 4 },
]

function diffusionKernel(algorithm: DitherAlgorithm): readonly DiffusionStep[] | null {
  switch (algorithm) {
    case 'floyd-steinberg':
      return FLOYD_STEINBERG
    case 'atkinson':
      return ATKINSON
    case 'jarvis':
      return JARVIS
    case 'stucki':
      return STUCKI
    case 'sierra-lite':
      return SIERRA_LITE
    default:
      return null
  }
}

function bayerMatrix(order: number): number[] {
  if (order <= 1) return [0]
  const half = order / 2
  const previous = bayerMatrix(half)
  const matrix = new Array<number>(order * order)

  for (let y = 0; y < half; y += 1) {
    for (let x = 0; x < half; x += 1) {
      const value = previous[y * half + x] ?? 0
      matrix[y * order + x] = 4 * value
      matrix[y * order + x + half] = 4 * value + 2
      matrix[(y + half) * order + x] = 4 * value + 3
      matrix[(y + half) * order + x + half] = 4 * value + 1
    }
  }

  return matrix
}

const BAYER: Record<2 | 4 | 8, readonly number[]> = {
  2: bayerMatrix(2),
  4: bayerMatrix(4),
  8: bayerMatrix(8),
}

function orderedThreshold(order: 2 | 4 | 8, x: number, y: number): number {
  const matrix = BAYER[order]
  const value = matrix[(y % order) * order + (x % order)] ?? 0
  return (value + 0.5) / (order * order) - 0.5
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

function writePixel(target: Uint8ClampedArray, index: number, color: Rgb): void {
  target[index] = color.r
  target[index + 1] = color.g
  target[index + 2] = color.b
  target[index + 3] = 255
}

export interface DitherOptions {
  readonly algorithm: DitherAlgorithm
  readonly palette: readonly Rgb[]
  readonly grayscale: boolean
  readonly brightness: number
  readonly contrast: number
  readonly gamma: number
  readonly threshold: number
}

function ordered(image: RgbaImage, options: DitherOptions): RgbaImage {
  const width = image.width
  const height = image.height
  const target = new Uint8ClampedArray(width * height * 4)
  const tone = createToneLut(options.brightness, options.contrast, options.gamma)
  const gray = createGrayMatcher(options.palette)
  const color = createColorMatcher(options.palette)
  const step = 255 / Math.max(1, options.palette.length - 1)
  const bias = options.grayscale ? options.threshold - 128 : 0
  const random = mulberry32(0x51ed270b)

  let order: 2 | 4 | 8 | null = null
  if (options.algorithm === 'bayer-2') order = 2
  else if (options.algorithm === 'bayer-4') order = 4
  else if (options.algorithm === 'bayer-8') order = 8

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const source = (y * width + x) * 4
      const r = tone[image.data[source] ?? 0] ?? 0
      const g = tone[image.data[source + 1] ?? 0] ?? 0
      const b = tone[image.data[source + 2] ?? 0] ?? 0

      let offset = 0
      if (order !== null) offset = orderedThreshold(order, x, y) * step
      else if (options.algorithm === 'noise') offset = (random() - 0.5) * step

      const pixel = (y * width + x) * 4
      if (options.grayscale) {
        const value = luminance(r, g, b) - bias + offset
        writePixel(target, pixel, gray(value))
      } else {
        writePixel(target, pixel, color(r + offset, g + offset, b + offset))
      }
    }
  }

  return { width, height, data: target }
}

function diffuse(
  image: RgbaImage,
  options: DitherOptions,
  kernel: readonly DiffusionStep[],
): RgbaImage {
  const width = image.width
  const height = image.height
  const channels = options.grayscale ? 1 : 3
  const target = new Uint8ClampedArray(width * height * 4)
  const tone = createToneLut(options.brightness, options.contrast, options.gamma)
  const gray = createGrayMatcher(options.palette)
  const color = createColorMatcher(options.palette)
  const bias = options.grayscale ? options.threshold - 128 : 0

  const current = new Float32Array(width * channels)
  const next = new Float32Array(width * channels)
  const after = new Float32Array(width * channels)

  function addError(row: Float32Array, index: number, error: number): void {
    row[index] = (row[index] ?? 0) + error
  }

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const source = (y * width + x) * 4
      const r = tone[image.data[source] ?? 0] ?? 0
      const g = tone[image.data[source + 1] ?? 0] ?? 0
      const b = tone[image.data[source + 2] ?? 0] ?? 0
      const pixel = (y * width + x) * 4
      let errorR = 0
      let errorG = 0
      let errorB = 0

      if (options.grayscale) {
        const base = luminance(r, g, b) - bias
        const value = base + (current[x] ?? 0)
        const chosen = gray(value)
        errorR = value - chosen.r
        writePixel(target, pixel, chosen)
      } else {
        const index = x * 3
        const valueR = r + (current[index] ?? 0)
        const valueG = g + (current[index + 1] ?? 0)
        const valueB = b + (current[index + 2] ?? 0)
        const chosen = color(valueR, valueG, valueB)
        errorR = valueR - chosen.r
        errorG = valueG - chosen.g
        errorB = valueB - chosen.b
        writePixel(target, pixel, chosen)
      }

      for (const step of kernel) {
        const offsetX = x + step.dx
        if (offsetX < 0 || offsetX >= width) continue
        const row = step.dy === 0 ? current : step.dy === 1 ? next : after
        const index = offsetX * channels
        addError(row, index, errorR * step.weight)
        if (channels === 3) {
          addError(row, index + 1, errorG * step.weight)
          addError(row, index + 2, errorB * step.weight)
        }
      }
    }

    current.set(next)
    next.set(after)
    after.fill(0)
    // current/next/after остаются теми же массивами: так нет аллокаций на строку.
  }

  return { width, height, data: target }
}

export function ditherImage(image: RgbaImage, options: DitherOptions): RgbaImage {
  const kernel = diffusionKernel(options.algorithm)
  if (kernel) return diffuse(image, options, kernel)
  return ordered(image, options)
}
