/** Пиксельный буфер проекта: чистые функции работают без DOM и тестируются в Node. */
export interface RgbaImage {
  readonly width: number
  readonly height: number
  readonly data: Uint8ClampedArray
}

export interface Rgb {
  readonly r: number
  readonly g: number
  readonly b: number
}

export type Mode = 'dither' | 'halftone' | 'ascii'

export type DitherAlgorithm =
  | 'floyd-steinberg'
  | 'atkinson'
  | 'jarvis'
  | 'stucki'
  | 'sierra-lite'
  | 'bayer-2'
  | 'bayer-4'
  | 'bayer-8'
  | 'noise'
  | 'none'

export type HalftoneShape = 'circle' | 'square' | 'diamond' | 'line'

export type AsciiOrientation = 'horizontal' | 'vertical'

export interface DitherParams {
  readonly algorithm: DitherAlgorithm
  /** Количество цветов палитры: 2–32. */
  readonly colors: number
  /** Ч/б: та же палитра, но в оттенках серого. */
  readonly grayscale: boolean
  readonly brightness: number
  readonly contrast: number
  readonly gamma: number
  readonly threshold: number
  /** Pixel scale: 1–8, эффект считается в уменьшенном разрешении. */
  readonly scale: number
}

export interface HalftoneParams {
  readonly cell: number
  readonly angle: number
  readonly shape: HalftoneShape
  readonly brightness: number
  readonly contrast: number
  readonly gamma: number
}

export interface AsciiParams {
  readonly cell: number
  /**
   * vertical — высокие ячейки, глиф стоит прямо;
   * horizontal — широкие ячейки, глиф повёрнут на 90°, изображение не поворачивается.
   */
  readonly orientation: AsciiOrientation
}

export interface Settings {
  readonly mode: Mode
  readonly dither: DitherParams
  readonly halftone: HalftoneParams
  readonly ascii: AsciiParams
}

export interface Size {
  readonly width: number
  readonly height: number
}
