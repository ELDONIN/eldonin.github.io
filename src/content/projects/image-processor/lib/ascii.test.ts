import { describe, expect, it } from 'vitest'
import { asciiCellSpec, asciiText, buildAsciiGrid, type AsciiGrid } from './ascii'
import { makeImage } from './testImage'

function grid(chars: readonly string[], cols: number, rows: number): AsciiGrid {
  return { cols, rows, cellWidth: 1, cellHeight: 1, chars }
}

describe('buildAsciiGrid', () => {
  it('строит сетку по половинам изображения', () => {
    const image = makeImage(20, 10, (x) => (x < 10 ? [0, 0, 0] : [255, 255, 255]))
    const result = buildAsciiGrid(image, 5, 5, ' .#')
    expect(result.cols).toBe(4)
    expect(result.rows).toBe(2)
    expect(result.chars.join('')).toBe('##  ##  ')
  })

  it('маленькое изображение даёт минимальную сетку', () => {
    const result = buildAsciiGrid(
      makeImage(4, 4, () => [0, 0, 0]),
      10,
      10,
      ' #',
    )
    expect(result.cols).toBe(1)
    expect(result.rows).toBe(1)
  })
})

describe('asciiCellSpec', () => {
  it('vertical: высокая ячейка, глиф прямой', () => {
    expect(asciiCellSpec(10, 6, 'vertical')).toEqual({ width: 6, height: 10, rotate: false })
  })

  it('horizontal: широкая ячейка, глиф повёрнут', () => {
    expect(asciiCellSpec(10, 6, 'horizontal')).toEqual({ width: 10, height: 6, rotate: true })
  })
})

describe('asciiText', () => {
  it('убирает хвостовые пробелы и завершает строку переводом', () => {
    const source = grid(['a', ' ', 'c', 'd', 'e', ' '], 3, 2)
    expect(asciiText(source)).toBe('a c\nde\n')
  })
})
