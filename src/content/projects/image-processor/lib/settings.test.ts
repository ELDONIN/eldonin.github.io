import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, sanitizeSettings } from './settings'

describe('sanitizeSettings', () => {
  it('пустое значение даёт дефолты', () => {
    expect(sanitizeSettings(undefined)).toEqual(DEFAULT_SETTINGS)
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(sanitizeSettings('broken')).toEqual(DEFAULT_SETTINGS)
  })

  it('сохраняет валидные значения', () => {
    const settings = sanitizeSettings({
      mode: 'halftone',
      dither: { algorithm: 'atkinson', colors: 12, grayscale: true, scale: 4 },
      halftone: { cell: 10, angle: 20, shape: 'line' },
      ascii: { cell: 14, orientation: 'horizontal' },
    })
    expect(settings.mode).toBe('halftone')
    expect(settings.dither.algorithm).toBe('atkinson')
    expect(settings.dither.colors).toBe(12)
    expect(settings.dither.grayscale).toBe(true)
    expect(settings.dither.scale).toBe(4)
    expect(settings.halftone.shape).toBe('line')
    expect(settings.ascii.orientation).toBe('horizontal')
  })

  it('отбрасывает удалённый invert из старого сохранения', () => {
    const settings = sanitizeSettings({
      dither: { invert: true },
      halftone: { invert: true },
      ascii: { invert: true },
    })
    expect(Object.hasOwn(settings.dither, 'invert')).toBe(false)
    expect(Object.hasOwn(settings.halftone, 'invert')).toBe(false)
    expect(Object.hasOwn(settings.ascii, 'invert')).toBe(false)
  })

  it('зажимает числа и отбрасывает неизвестные варианты', () => {
    const settings = sanitizeSettings({
      mode: 'unknown',
      dither: {
        algorithm: 'galaxy',
        colors: 100,
        brightness: -999,
        contrast: 999,
        gamma: 42,
        threshold: -5,
        scale: 0,
      },
      halftone: { cell: 1, angle: 300, shape: 'star' },
      ascii: { cell: 99, orientation: 'diagonal' },
    })
    expect(settings.mode).toBe(DEFAULT_SETTINGS.mode)
    expect(settings.dither.algorithm).toBe(DEFAULT_SETTINGS.dither.algorithm)
    expect(settings.dither.colors).toBe(32)
    expect(settings.dither.brightness).toBe(-100)
    expect(settings.dither.contrast).toBe(100)
    expect(settings.dither.gamma).toBe(3)
    expect(settings.dither.threshold).toBe(0)
    expect(settings.dither.scale).toBe(1)
    expect(settings.halftone.cell).toBe(2)
    expect(settings.halftone.angle).toBe(90)
    expect(settings.halftone.shape).toBe(DEFAULT_SETTINGS.halftone.shape)
    expect(settings.ascii.cell).toBe(32)
    expect(settings.ascii.orientation).toBe(DEFAULT_SETTINGS.ascii.orientation)
  })
})
