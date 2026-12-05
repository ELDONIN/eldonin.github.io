import { describe, expect, it } from 'vitest'
import { applyTone, createToneLut, luminance } from './luma'

describe('luminance', () => {
  it('белый и чёрный дают крайние значения', () => {
    expect(luminance(255, 255, 255)).toBeCloseTo(255, 5)
    expect(luminance(0, 0, 0)).toBe(0)
  })
})

describe('applyTone', () => {
  it('нейтральные настройки не меняют значение', () => {
    expect(applyTone(128, 0, 0, 1)).toBe(128)
  })

  it('яркость сдвигает и зажимает', () => {
    expect(applyTone(200, 100, 0, 1)).toBe(255)
    expect(applyTone(50, -100, 0, 1)).toBe(0)
  })

  it('гамма больше единицы затемняет середину', () => {
    expect(applyTone(128, 0, 0, 2)).toBeLessThan(128)
  })

  it('LUT повторяет applyTone', () => {
    const lut = createToneLut(0, 0, 1)
    for (let value = 0; value < 256; value += 1) expect(lut[value]).toBe(value)
  })
})
