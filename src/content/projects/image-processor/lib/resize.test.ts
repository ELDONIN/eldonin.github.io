import { describe, expect, it } from 'vitest'
import { fitSize } from './fit'
import { resizeRgba, scaleNearest } from './resize'
import { makeImage, solidImage } from './testImage'

describe('fitSize', () => {
  it('вписывает по длинной стороне без апскейла', () => {
    expect(fitSize(4000, 2000, 1000)).toEqual({ width: 1000, height: 500 })
    expect(fitSize(100, 50, 1000)).toEqual({ width: 100, height: 50 })
    expect(fitSize(0, 10, 1000)).toEqual({ width: 1, height: 1 })
  })
})

describe('resizeRgba', () => {
  it('усредняет блок пикселей', () => {
    const image = makeImage(2, 2, (x, y) => (x + y === 1 ? [255, 255, 255] : [0, 0, 0]))
    const resized = resizeRgba(image, 1, 1)
    expect(resized.width).toBe(1)
    expect(resized.data[0]).toBe(128)
    expect(resized.data[3]).toBe(255)
  })

  it('не меняет однородное изображение', () => {
    const image = solidImage(8, 8, 42)
    const resized = resizeRgba(image, 4, 4)
    for (let index = 0; index < resized.data.length; index += 4) {
      expect(resized.data[index]).toBe(42)
      expect(resized.data[index + 3]).toBe(255)
    }
  })
})

describe('scaleNearest', () => {
  it('растягивает пиксель в блок', () => {
    const image = makeImage(1, 1, () => [10, 20, 30])
    const scaled = scaleNearest(image, 3)
    expect(scaled.width).toBe(3)
    expect(scaled.height).toBe(3)
    for (let y = 0; y < 3; y += 1) {
      for (let x = 0; x < 3; x += 1) {
        const index = (y * 3 + x) * 4
        expect(scaled.data[index]).toBe(10)
        expect(scaled.data[index + 1]).toBe(20)
        expect(scaled.data[index + 2]).toBe(30)
      }
    }
  })
})
