import { luminance } from './luma'
import type { AsciiOrientation, RgbaImage } from './types'

export const ASCII_RAMP = ' .:-=+*#%@'

export interface AsciiGrid {
  readonly cols: number
  readonly rows: number
  readonly cellWidth: number
  readonly cellHeight: number
  /** Символы row-major, длина cols × rows. */
  readonly chars: readonly string[]
}

export interface AsciiCellSpec {
  readonly width: number
  readonly height: number
  /** true — глиф поворачивается на 90°, длинная сторона становится горизонтальной. */
  readonly rotate: boolean
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/**
 * Ориентация меняет только форму ячейки и поворот глифа:
 * vertical — высокая ячейка, horizontal — широкая; изображение не поворачивается.
 */
export function asciiCellSpec(
  cell: number,
  advance: number,
  orientation: AsciiOrientation,
): AsciiCellSpec {
  const height = Math.max(1, Math.round(cell))
  const width = Math.max(1, Math.round(advance))
  return orientation === 'horizontal'
    ? { width: height, height: width, rotate: true }
    : { width, height, rotate: false }
}

/** Строит сетку символов: средняя яркость ячейки → ramp. */
export function buildAsciiGrid(
  image: RgbaImage,
  cellWidth: number,
  cellHeight: number,
  ramp: string,
): AsciiGrid {
  const width = Math.max(1, Math.round(cellWidth))
  const height = Math.max(1, Math.round(cellHeight))
  const cols = Math.max(1, Math.floor(image.width / width))
  const rows = Math.max(1, Math.floor(image.height / height))
  const chars: string[] = []
  const density = ramp.length > 0 ? ramp : ' '

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x0 = col * width
      const y0 = row * height
      const x1 = Math.min(image.width, x0 + width)
      const y1 = Math.min(image.height, y0 + height)
      let sum = 0
      let count = 0
      for (let y = y0; y < y1; y += 1) {
        for (let x = x0; x < x1; x += 1) {
          const index = (y * image.width + x) * 4
          sum += luminance(
            image.data[index] ?? 0,
            image.data[index + 1] ?? 0,
            image.data[index + 2] ?? 0,
          )
          count += 1
        }
      }
      const average = count > 0 ? sum / count : 255
      const level = Math.round((1 - average / 255) * (density.length - 1))
      chars.push(density[clamp(level, 0, density.length - 1)] ?? ' ')
    }
  }

  return { cols, rows, cellWidth: width, cellHeight: height, chars }
}

/** Текст без хвостовых пробелов; последняя строка завершается переводом строки. */
export function asciiText(grid: AsciiGrid): string {
  const lines: string[] = []
  for (let row = 0; row < grid.rows; row += 1) {
    const line = grid.chars.slice(row * grid.cols, (row + 1) * grid.cols).join('')
    lines.push(line.replace(/\s+$/, ''))
  }
  return `${lines.join('\n')}\n`
}
