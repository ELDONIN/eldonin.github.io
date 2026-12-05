import { createToneLut, luminance } from './luma'
import type { HalftoneParams, HalftoneShape, RgbaImage } from './types'

interface CellAccumulator {
  sum: number
  count: number
}

const KEY_OFFSET = 16_384
const KEY_WIDTH = 32_768

function cellKey(cellX: number, cellY: number): number {
  return (cellY + KEY_OFFSET) * KEY_WIDTH + (cellX + KEY_OFFSET)
}

function clamp01(value: number): number {
  if (value <= 0) return 0
  if (value >= 1) return 1
  return value
}

/**
 * Покрытие пикселя аналитической фигурой: 1 px мягкий край вместо жёсткой
 * пиксельной маски, поэтому точки остаются круглыми и симметричными.
 */
export function halftoneShapeAlpha(
  shape: HalftoneShape,
  dx: number,
  dy: number,
  cell: number,
  coverage: number,
): number {
  const half = cell / 2
  const amount = clamp01(coverage)
  if (amount <= 0) return 0

  switch (shape) {
    case 'square': {
      const halfSide = half * Math.sqrt(amount)
      return clamp01(0.5 + halfSide - Math.max(Math.abs(dx), Math.abs(dy)))
    }
    case 'diamond': {
      if (amount >= 0.92) return 1
      const radius = half * Math.sqrt(amount * 2)
      return clamp01(0.5 + radius - (Math.abs(dx) + Math.abs(dy)))
    }
    case 'line': {
      const thickness = half * amount
      return clamp01(0.5 + thickness - Math.abs(dy))
    }
    case 'circle':
    default: {
      // При почти полной заливке круг не может закрыть углы ячейки — отдаём солид.
      if (amount >= 0.92) return 1
      const radius = half * Math.sqrt(amount / (Math.PI / 4))
      return clamp01(0.5 + radius - Math.hypot(dx, dy))
    }
  }
}

/** AM-растр: средняя яркость ячейки задаёт размер точки. */
export function halftoneImage(image: RgbaImage, params: HalftoneParams): RgbaImage {
  const width = image.width
  const height = image.height
  const target = new Uint8ClampedArray(width * height * 4)
  const tone = createToneLut(params.brightness, params.contrast, params.gamma)
  const cell = Math.max(2, Math.round(params.cell))
  const angle = (Math.max(0, Math.min(90, params.angle)) * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const cells = new Map<number, CellAccumulator>()

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const source = (y * width + x) * 4
      const luma = luminance(
        tone[image.data[source] ?? 0] ?? 0,
        tone[image.data[source + 1] ?? 0] ?? 0,
        tone[image.data[source + 2] ?? 0] ?? 0,
      )
      const rx = (x + 0.5) * cos + (y + 0.5) * sin
      const ry = -(x + 0.5) * sin + (y + 0.5) * cos
      const key = cellKey(Math.floor(rx / cell), Math.floor(ry / cell))
      const accumulator = cells.get(key)
      if (accumulator) {
        accumulator.sum += luma
        accumulator.count += 1
      } else {
        cells.set(key, { sum: luma, count: 1 })
      }
    }
  }

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const rx = (x + 0.5) * cos + (y + 0.5) * sin
      const ry = -(x + 0.5) * sin + (y + 0.5) * cos
      const baseX = Math.floor(rx / cell)
      const baseY = Math.floor(ry / cell)
      let ink = 0

      // Соседние ячейки нужны, чтобы точки при высокой заливке соединялись,
      // а не обрезались границей собственной ячейки.
      for (let ny = baseY - 1; ny <= baseY + 1; ny += 1) {
        for (let nx = baseX - 1; nx <= baseX + 1; nx += 1) {
          const accumulator = cells.get(cellKey(nx, ny))
          if (!accumulator || accumulator.count === 0) continue
          const coverage = 1 - accumulator.sum / accumulator.count / 255
          if (coverage <= 0) continue
          const centerX = (nx + 0.5) * cell
          const centerY = (ny + 0.5) * cell
          const alpha = halftoneShapeAlpha(params.shape, rx - centerX, ry - centerY, cell, coverage)
          if (alpha > ink) ink = alpha
          if (ink >= 1) break
        }
        if (ink >= 1) break
      }

      const value = Math.round((1 - ink) * 255)
      const index = (y * width + x) * 4
      target[index] = value
      target[index + 1] = value
      target[index + 2] = value
      target[index + 3] = 255
    }
  }

  return { width, height, data: target }
}
