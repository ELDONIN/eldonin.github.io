import type { AsciiGrid } from './ascii'
import type { AsciiOrientation, RgbaImage } from './types'

const FALLBACK_FONT = 'monospace'

function fontFamily(): string {
  if (typeof document === 'undefined') return FALLBACK_FONT
  const value = getComputedStyle(document.documentElement).getPropertyValue('--font-mono').trim()
  return value === '' ? FALLBACK_FONT : value
}

function fontPixels(cell: number): number {
  return Math.max(6, Math.round(cell))
}

/** Ширина моноширинного глифа при кегле, равном размеру ячейки. */
export function measureAsciiGlyph(cell: number): { advance: number } {
  const size = Math.max(4, Math.round(cell))
  if (typeof document === 'undefined') return { advance: Math.round(size * 0.62) }

  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) return { advance: Math.round(size * 0.62) }

  context.font = `${String(fontPixels(size))}px ${fontFamily()}`
  return { advance: Math.max(2, Math.round(context.measureText('M').width)) }
}

/**
 * Рисует ASCII-сетку в непрозрачную ч/б картинку (чёрные глифы на белом).
 * При horizontal поворачивается только глиф внутри широкой ячейки.
 */
export function renderAsciiImage(grid: AsciiGrid, orientation: AsciiOrientation): RgbaImage {
  const width = grid.cols * grid.cellWidth
  const height = grid.rows * grid.cellHeight
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Canvas is unavailable in this browser.')

  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, width, height)
  context.fillStyle = '#000000'
  context.font = `${String(fontPixels(Math.max(grid.cellWidth, grid.cellHeight)))}px ${fontFamily()}`
  context.textAlign = 'center'
  context.textBaseline = 'middle'

  for (let row = 0; row < grid.rows; row += 1) {
    for (let col = 0; col < grid.cols; col += 1) {
      const char = grid.chars[row * grid.cols + col] ?? ' '
      if (char === ' ') continue
      const x = (col + 0.5) * grid.cellWidth
      const y = (row + 0.5) * grid.cellHeight
      context.save()
      context.translate(x, y)
      if (orientation === 'horizontal') context.rotate(Math.PI / 2)
      context.fillText(char, 0, 0)
      context.restore()
    }
  }

  const data = context.getImageData(0, 0, width, height).data
  return { width, height, data }
}
