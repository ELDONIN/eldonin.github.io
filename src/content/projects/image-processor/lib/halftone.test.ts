import { describe, expect, it } from 'vitest'
import { halftoneImage, halftoneShapeAlpha } from './halftone'
import { solidImage } from './testImage'
import type { HalftoneParams } from './types'

const base: HalftoneParams = {
  cell: 4,
  angle: 0,
  shape: 'circle',
  brightness: 0,
  contrast: 0,
  gamma: 1,
}

function darkCount(data: Uint8ClampedArray): number {
  let count = 0
  for (let index = 0; index < data.length; index += 4) {
    if ((data[index] ?? 255) < 128) count += 1
  }
  return count
}

function valueAt(data: Uint8ClampedArray, width: number, x: number, y: number): number {
  return data[(y * width + x) * 4] ?? 0
}

describe('halftoneShapeAlpha', () => {
  it('симметричен относительно центра ячейки', () => {
    for (const shape of ['circle', 'square', 'diamond', 'line'] as const) {
      const center = halftoneShapeAlpha(shape, 0, 0, 8, 0.4)
      expect(halftoneShapeAlpha(shape, 1.5, 0, 8, 0.4)).toBe(
        halftoneShapeAlpha(shape, -1.5, 0, 8, 0.4),
      )
      expect(halftoneShapeAlpha(shape, 0, 1.5, 8, 0.4)).toBe(
        halftoneShapeAlpha(shape, 0, -1.5, 8, 0.4),
      )
      expect(center).toBeGreaterThan(0)
    }
  })
})

describe('halftoneImage', () => {
  it('чёрное поле полностью чёрное, белое — белое', () => {
    const black = halftoneImage(solidImage(16, 16, 0), base)
    const white = halftoneImage(solidImage(16, 16, 255), base)
    expect(darkCount(black.data)).toBe(16 * 16)
    expect(darkCount(white.data)).toBe(0)
    for (let index = 0; index < black.data.length; index += 4) {
      expect(black.data[index]).toBe(0)
      expect(white.data[index]).toBe(255)
    }
  })

  it('покрытие монотонно растёт с темнотой', () => {
    const values = [255, 192, 128, 64, 0]
    const counts = values.map((value) =>
      darkCount(halftoneImage(solidImage(24, 24, value), base).data),
    )
    for (let index = 1; index < counts.length; index += 1) {
      expect(counts[index] ?? 0).toBeGreaterThanOrEqual(counts[index - 1] ?? 0)
    }
  })

  it('точки симметричны по горизонтали и вертикали', () => {
    const result = halftoneImage(solidImage(64, 64, 128), { ...base, cell: 8 })
    for (let y = 0; y < 64; y += 1) {
      for (let x = 0; x < 64; x += 1) {
        const value = valueAt(result.data, 64, x, y)
        expect(valueAt(result.data, 64, 63 - x, y)).toBe(value)
        expect(valueAt(result.data, 64, x, 63 - y)).toBe(value)
      }
    }
  })

  it('края точек сглажены, а не срублены в 1-bit', () => {
    const result = halftoneImage(solidImage(32, 32, 128), { ...base, cell: 8 })
    const values = new Set<number>()
    for (let index = 0; index < result.data.length; index += 4) {
      values.add(result.data[index] ?? 0)
    }
    expect([...values].some((value) => value > 0 && value < 255)).toBe(true)
  })

  it('форма точки меняет рисунок', () => {
    const circle = halftoneImage(solidImage(16, 16, 128), { ...base, cell: 8, shape: 'circle' })
    const line = halftoneImage(solidImage(16, 16, 128), { ...base, cell: 8, shape: 'line' })
    expect(Array.from(circle.data)).not.toEqual(Array.from(line.data))
  })

  it('детерминирован', () => {
    const first = halftoneImage(solidImage(19, 13, 90), { ...base, angle: 33, shape: 'diamond' })
    const second = halftoneImage(solidImage(19, 13, 90), { ...base, angle: 33, shape: 'diamond' })
    expect(Array.from(first.data)).toEqual(Array.from(second.data))
  })
})
