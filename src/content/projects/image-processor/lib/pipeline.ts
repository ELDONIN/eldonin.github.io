import { ditherImage } from './dither'
import { clampInt } from './fit'
import { halftoneImage } from './halftone'
import { buildPalette } from './palette'
import { resizeRgba, scaleNearest } from './resize'
import type { DitherParams, HalftoneParams, RgbaImage } from './types'

/**
 * Dither в разрешении, уменьшенном в pixel scale раз, затем nearest-neighbor обратно:
 * так «крупные пиксели» действительно состоят из одного цвета.
 */
export function renderDither(work: RgbaImage, params: DitherParams): RgbaImage {
  const scale = clampInt(params.scale, 1, 8)
  const width = Math.max(1, Math.ceil(work.width / scale))
  const height = Math.max(1, Math.ceil(work.height / scale))
  const effect = scale === 1 ? work : resizeRgba(work, width, height)
  const palette = buildPalette(work, params.colors, params.grayscale)
  const dithered = ditherImage(effect, {
    algorithm: params.algorithm,
    palette,
    grayscale: params.grayscale,
    brightness: params.brightness,
    contrast: params.contrast,
    gamma: params.gamma,
    threshold: params.threshold,
  })
  return scale === 1 ? dithered : scaleNearest(dithered, scale)
}

export function renderHalftone(work: RgbaImage, params: HalftoneParams): RgbaImage {
  return halftoneImage(work, params)
}
