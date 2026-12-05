import { clampNumber } from './fit'

/** Rec. 709: luma в 0–255. */
export function luminance(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function clampByte(value: number): number {
  if (value <= 0) return 0
  if (value >= 255) return 255
  return Math.round(value)
}

/**
 * Яркость → контраст → гамма. Значения на входе и выходе — байты 0–255.
 * brightness: −100…100 (сдвиг), contrast: −100…100, gamma: 0.2…3.
 */
export function applyTone(
  value: number,
  brightness: number,
  contrast: number,
  gamma: number,
): number {
  const shifted = value + brightness
  const c = clampNumber(contrast, -100, 100) * 2.55
  const factor = (259 * (c + 255)) / (255 * (259 - c))
  const contrasted = factor * (shifted - 128) + 128
  const safe = Math.max(0, Math.min(255, contrasted)) / 255
  const toned = 255 * Math.pow(safe, clampNumber(gamma, 0.2, 3))
  return clampByte(toned)
}

export function createToneLut(
  brightness: number,
  contrast: number,
  gamma: number,
): Uint8ClampedArray {
  const lut = new Uint8ClampedArray(256)
  for (let value = 0; value < 256; value += 1) {
    lut[value] = applyTone(value, brightness, contrast, gamma)
  }
  return lut
}
