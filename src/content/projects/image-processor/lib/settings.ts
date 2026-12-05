import { clampInt, clampNumber } from './fit'
import { clampColors } from './palette'
import type { AsciiOrientation, DitherAlgorithm, HalftoneShape, Mode, Settings } from './types'

export const SETTINGS_KEY = 'image_processor_v2'

export const DITHER_ALGORITHMS: readonly DitherAlgorithm[] = [
  'floyd-steinberg',
  'atkinson',
  'jarvis',
  'stucki',
  'sierra-lite',
  'bayer-2',
  'bayer-4',
  'bayer-8',
  'noise',
  'none',
]

export const HALFTONE_SHAPES: readonly HalftoneShape[] = ['circle', 'square', 'diamond', 'line']

export const ORIENTATIONS: readonly AsciiOrientation[] = ['horizontal', 'vertical']

const MODES: readonly Mode[] = ['dither', 'halftone', 'ascii']

export const DEFAULT_SETTINGS: Settings = {
  mode: 'dither',
  dither: {
    algorithm: 'floyd-steinberg',
    colors: 8,
    grayscale: false,
    brightness: 0,
    contrast: 0,
    gamma: 1,
    threshold: 128,
    scale: 1,
  },
  halftone: {
    cell: 8,
    angle: 45,
    shape: 'circle',
    brightness: 0,
    contrast: 0,
    gamma: 1,
  },
  ascii: {
    cell: 10,
    orientation: 'vertical',
  },
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
}

function pickEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  if (typeof value === 'string' && allowed.some((item) => item === value)) return value as T
  return fallback
}

function pickBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

function pickNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return clampNumber(value, min, max)
}

function pickInteger(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return clampInt(value, min, max)
}

/** Неизвестные поля и версии отбрасываются: сохранение не ломает панель. */
export function sanitizeSettings(value: unknown): Settings {
  const root = asRecord(value)
  const dither = asRecord(root.dither)
  const halftone = asRecord(root.halftone)
  const ascii = asRecord(root.ascii)
  const defaults = DEFAULT_SETTINGS

  return {
    mode: pickEnum(root.mode, MODES, defaults.mode),
    dither: {
      algorithm: pickEnum(dither.algorithm, DITHER_ALGORITHMS, defaults.dither.algorithm),
      colors: clampColors(pickInteger(dither.colors, 2, 32, defaults.dither.colors)),
      grayscale: pickBoolean(dither.grayscale, defaults.dither.grayscale),
      brightness: pickNumber(dither.brightness, -100, 100, defaults.dither.brightness),
      contrast: pickNumber(dither.contrast, -100, 100, defaults.dither.contrast),
      gamma: pickNumber(dither.gamma, 0.2, 3, defaults.dither.gamma),
      threshold: pickInteger(dither.threshold, 0, 255, defaults.dither.threshold),
      scale: pickInteger(dither.scale, 1, 8, defaults.dither.scale),
    },
    halftone: {
      cell: pickInteger(halftone.cell, 2, 24, defaults.halftone.cell),
      angle: pickInteger(halftone.angle, 0, 90, defaults.halftone.angle),
      shape: pickEnum(halftone.shape, HALFTONE_SHAPES, defaults.halftone.shape),
      brightness: pickNumber(halftone.brightness, -100, 100, defaults.halftone.brightness),
      contrast: pickNumber(halftone.contrast, -100, 100, defaults.halftone.contrast),
      gamma: pickNumber(halftone.gamma, 0.2, 3, defaults.halftone.gamma),
    },
    ascii: {
      cell: pickInteger(ascii.cell, 6, 32, defaults.ascii.cell),
      orientation: pickEnum(ascii.orientation, ORIENTATIONS, defaults.ascii.orientation),
    },
  }
}

export function loadSettings(): Settings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY)
    if (raw === null) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw) as unknown
    return sanitizeSettings(parsed)
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function saveSettings(settings: Settings): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  } catch {
    // Квота или приватный режим: настройки просто не сохранятся.
  }
}
