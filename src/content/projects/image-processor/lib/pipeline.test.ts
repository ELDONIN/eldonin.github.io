import { describe, expect, it } from 'vitest'
import { buildPalette } from './palette'
import { renderDither, renderHalftone } from './pipeline'
import { makeImage } from './testImage'
import type { DitherParams, HalftoneParams } from './types'

const dither: DitherParams = {
  algorithm: 'floyd-steinberg',
  colors: 4,
  grayscale: false,
  brightness: 0,
  contrast: 0,
  gamma: 1,
  threshold: 128,
  scale: 1,
}

const halftone: HalftoneParams = {
  cell: 6,
  angle: 45,
  shape: 'circle',
  brightness: 0,
  contrast: 0,
  gamma: 1,
}

const work = makeImage(30, 20, (x, y) => [(x * 8) % 256, (y * 12) % 256, 90])

describe('renderDither', () => {
  it('pixel scale уменьшает расчёт и возвращает исходный размер', () => {
    const result = renderDither(work, { ...dither, scale: 3 })
    expect(result.width).toBe(30)
    expect(result.height).toBe(21)
  })

  it('цвета результата входят в палитру изображения', () => {
    const palette = buildPalette(work, dither.colors, dither.grayscale)
    const allowed = new Set(
      palette.map((color) => `${String(color.r)},${String(color.g)},${String(color.b)}`),
    )
    const result = renderDither(work, dither)
    for (let index = 0; index < result.data.length; index += 4) {
      const key = `${String(result.data[index] ?? 0)},${String(result.data[index + 1] ?? 0)},${String(result.data[index + 2] ?? 0)}`
      expect(allowed.has(key)).toBe(true)
    }
  })

  it('ч/б режим даёт серые пиксели', () => {
    const result = renderDither(work, { ...dither, grayscale: true, colors: 4 })
    for (let index = 0; index < result.data.length; index += 4) {
      expect(result.data[index]).toBe(result.data[index + 1])
      expect(result.data[index + 1]).toBe(result.data[index + 2])
    }
  })
})

describe('renderHalftone', () => {
  it('возвращает исходный размер и серые пиксели', () => {
    const result = renderHalftone(work, halftone)
    expect(result.width).toBe(30)
    expect(result.height).toBe(20)
    for (let index = 0; index < result.data.length; index += 4) {
      const value = result.data[index] ?? 0
      expect(result.data[index + 1]).toBe(value)
      expect(result.data[index + 2]).toBe(value)
    }
  })
})
