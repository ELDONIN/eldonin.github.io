import type { Size } from './types'

/** Вписывает размер в квадрат maxSide без апскейла. */
export function fitSize(width: number, height: number, maxSide: number): Size {
  if (width <= 0 || height <= 0) return { width: 1, height: 1 }
  const side = Math.max(width, height)
  if (side <= maxSide) return { width, height }
  const ratio = maxSide / side
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  }
}

export function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, Math.round(value)))
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, value))
}
