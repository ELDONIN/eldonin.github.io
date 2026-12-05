import { describe, expect, it } from 'vitest'
import {
  buildPalette,
  clampColors,
  createColorMatcher,
  createGrayMatcher,
  grayPalette,
  medianCut,
} from './palette'
import { makeImage, solidImage } from './testImage'

describe('grayPalette', () => {
  it('два уровня — чистый ч/б', () => {
    expect(grayPalette(2)).toEqual([
      { r: 0, g: 0, b: 0 },
      { r: 255, g: 255, b: 255 },
    ])
  })

  it('уровни идут от чёрного к белому', () => {
    expect(grayPalette(4).map((color) => color.r)).toEqual([0, 85, 170, 255])
  })

  it('количество ограничено 2–32', () => {
    expect(grayPalette(1)).toHaveLength(2)
    expect(grayPalette(100)).toHaveLength(32)
    expect(clampColors(0)).toBe(2)
  })
})

describe('medianCut', () => {
  const colors = [
    [255, 0, 0],
    [0, 255, 0],
    [0, 0, 255],
    [255, 255, 0],
  ] as const

  it('находит заданные цвета', () => {
    const image = makeImage(4, 1, (x) => colors[x] ?? [0, 0, 0])
    const palette = medianCut(image, 4)
    const found = new Set(
      palette.map((color) => `${String(color.r)},${String(color.g)},${String(color.b)}`),
    )
    expect(found).toEqual(
      new Set(colors.map((color) => `${String(color[0])},${String(color[1])},${String(color[2])}`)),
    )
  })

  it('детерминирован и возвращает ровно count цветов', () => {
    const image = makeImage(64, 2, (x) => [(x * 4) % 256, (x * 7) % 256, (x * 11) % 256])
    const first = medianCut(image, 12)
    const second = medianCut(image, 12)
    expect(first).toEqual(second)
    expect(first).toHaveLength(12)
  })

  it('плоское изображение добивается дублями', () => {
    const palette = buildPalette(solidImage(8, 8, 90), 8, false)
    expect(palette).toHaveLength(8)
    expect(new Set(palette.map((color) => color.r))).toEqual(new Set([90]))
  })
})

describe('матчеры палитры', () => {
  it('цветной матчер возвращает ближайший цвет', () => {
    const match = createColorMatcher([
      { r: 255, g: 0, b: 0 },
      { r: 0, g: 0, b: 255 },
    ])
    expect(match(250, 5, 5)).toEqual({ r: 255, g: 0, b: 0 })
    expect(match(10, 10, 240)).toEqual({ r: 0, g: 0, b: 255 })
  })

  it('серый матчер выбирает уровень по яркости', () => {
    const match = createGrayMatcher(grayPalette(3))
    expect(match(0).r).toBe(0)
    expect(match(130).r).toBe(128)
    expect(match(255).r).toBe(255)
  })
})
