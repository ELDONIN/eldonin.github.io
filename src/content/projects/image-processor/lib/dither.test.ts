import { describe, expect, it } from 'vitest'
import { ditherImage, type DitherOptions } from './dither'
import { DITHER_ALGORITHMS } from './settings'
import { makeImage, solidImage } from './testImage'
import type { DitherAlgorithm } from './types'

const BLACK = { r: 0, g: 0, b: 0 }
const WHITE = { r: 255, g: 255, b: 255 }
const RED = { r: 255, g: 0, b: 0 }
const GREEN = { r: 0, g: 255, b: 0 }
const BLUE = { r: 0, g: 0, b: 255 }

function options(algorithm: DitherAlgorithm, patch: Partial<DitherOptions> = {}): DitherOptions {
  return {
    algorithm,
    palette: [BLACK, WHITE],
    grayscale: true,
    brightness: 0,
    contrast: 0,
    gamma: 1,
    threshold: 128,
    ...patch,
  }
}

describe('ditherImage: крайние значения', () => {
  it('чёрное остаётся чёрным, белое — белым для всех алгоритмов', () => {
    for (const algorithm of DITHER_ALGORITHMS) {
      const black = ditherImage(solidImage(8, 8, 0), options(algorithm))
      const white = ditherImage(solidImage(8, 8, 255), options(algorithm))
      for (let index = 0; index < black.data.length; index += 4) {
        expect(black.data[index]).toBe(0)
        expect(white.data[index]).toBe(255)
      }
    }
  })

  it('порог сдвигает ч/б', () => {
    const dark = ditherImage(solidImage(4, 4, 128), options('none', { threshold: 255 }))
    const light = ditherImage(solidImage(4, 4, 128), options('none', { threshold: 0 }))
    expect(dark.data[0]).toBe(0)
    expect(light.data[0]).toBe(255)
  })
})

describe('ditherImage: палитра и цвета', () => {
  it('цветной режим выдаёт только цвета палитры', () => {
    const image = makeImage(16, 16, (x, y) => [x * 16, y * 16, 128])
    const result = ditherImage(
      image,
      options('floyd-steinberg', { palette: [RED, GREEN, BLUE], grayscale: false }),
    )
    const paletteKeys = new Set(['255,0,0', '0,255,0', '0,0,255'])
    for (let index = 0; index < result.data.length; index += 4) {
      const key = `${String(result.data[index] ?? 0)},${String(result.data[index + 1] ?? 0)},${String(result.data[index + 2] ?? 0)}`
      expect(paletteKeys.has(key)).toBe(true)
    }
  })

  it('ч/б режим выдаёт только серые пиксели', () => {
    const image = makeImage(8, 8, (x) => [x * 30, 255 - x * 30, 100])
    const result = ditherImage(image, options('jarvis'))
    for (let index = 0; index < result.data.length; index += 4) {
      expect(result.data[index]).toBe(result.data[index + 1])
      expect(result.data[index + 1]).toBe(result.data[index + 2])
    }
  })

  it('квантование без дизеринга выбирает ближайший уровень', () => {
    const image = solidImage(2, 2, 200)
    const result = ditherImage(image, options('none'))
    expect(result.data[0]).toBe(255)
  })
})

describe('ditherImage: устойчивость', () => {
  it('Bayer 2×2 даёт смесь на середине серого', () => {
    const result = ditherImage(solidImage(8, 8, 128), options('bayer-2'))
    const values = new Set<number>()
    for (let index = 0; index < result.data.length; index += 4) {
      values.add(result.data[index] ?? 0)
    }
    expect(values).toEqual(new Set([0, 255]))
  })

  it('Floyd–Steinberg сохраняет среднюю яркость', () => {
    const result = ditherImage(solidImage(16, 16, 128), options('floyd-steinberg'))
    let white = 0
    for (let index = 0; index < result.data.length; index += 4) {
      if ((result.data[index] ?? 0) > 127) white += 1
    }
    expect(white).toBeGreaterThan(100)
    expect(white).toBeLessThan(156)
  })

  it('детерминирован', () => {
    const image = makeImage(9, 7, (x, y) => [(x * 29) % 256, (y * 53) % 256, 64])
    const first = ditherImage(
      image,
      options('noise', { palette: [RED, GREEN, BLUE], grayscale: false }),
    )
    const second = ditherImage(
      image,
      options('noise', { palette: [RED, GREEN, BLUE], grayscale: false }),
    )
    expect(Array.from(first.data)).toEqual(Array.from(second.data))
  })
})
