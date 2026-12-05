import { ASCII_RAMP, asciiCellSpec, buildAsciiGrid } from './ascii'
import { measureAsciiGlyph, renderAsciiImage } from './asciiRender'
import { renderDither, renderHalftone } from './pipeline'
import type { RgbaImage, Settings } from './types'

export function renderMode(work: RgbaImage, settings: Settings): RgbaImage {
  if (settings.mode === 'dither') return renderDither(work, settings.dither)
  if (settings.mode === 'halftone') return renderHalftone(work, settings.halftone)

  const glyph = measureAsciiGlyph(settings.ascii.cell)
  const spec = asciiCellSpec(settings.ascii.cell, glyph.advance, settings.ascii.orientation)
  const grid = buildAsciiGrid(work, spec.width, spec.height, ASCII_RAMP)
  return renderAsciiImage(grid, settings.ascii.orientation)
}
