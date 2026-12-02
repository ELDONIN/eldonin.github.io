import { describe, expect, it } from 'vitest'
import {
  CARD_ARTS,
  CARD_ART_HEIGHT,
  CARD_ART_WIDTH,
  CARD_HEADER_ROWS,
  CARD_HEIGHT,
  CARD_WIDTH,
  buildCardGrid,
} from './cards'
import { textLength } from './core'

function lines(cards: number): { title: string; art: readonly string[] }[] {
  return Array.from({ length: cards }, (_item, index) => ({
    title: `Card ${String(index + 1)}`,
    art: [],
  }))
}

describe('cards: мини-арты', () => {
  it('все арты одного габарита 16x6', () => {
    for (const [id, art] of Object.entries(CARD_ARTS)) {
      expect(art, id).toHaveLength(CARD_ART_HEIGHT)
      for (const line of art) {
        expect(textLength(line), id).toBeLessThanOrEqual(CARD_ART_WIDTH)
      }
    }
  })

  it('у Reset data есть непустой арт корзины', () => {
    expect(CARD_ARTS.reset.length).toBe(CARD_ART_HEIGHT)
  })
})

describe('cards: сетка', () => {
  it('на десктопе ставит три карточки в ряд', () => {
    const grid = buildCardGrid(lines(3), 72, -1)
    expect(grid.columns).toBe(3)
    expect(grid.width).toBe(3 * CARD_WIDTH + 2 * 1)
    expect(grid.height).toBe(CARD_HEIGHT)
    expect(grid.placements.map((item) => item.x)).toEqual([0, CARD_WIDTH + 1, 2 * (CARD_WIDTH + 1)])
    expect(Math.max(...grid.lines.map(textLength))).toBe(grid.width)
  })

  it('в компактном режиме переносит третью карточку вниз', () => {
    const grid = buildCardGrid(lines(3), 46, -1)
    expect(grid.columns).toBe(2)
    expect(grid.width).toBe(2 * CARD_WIDTH + 1)
    expect(grid.height).toBe(2 * CARD_HEIGHT + 1)
    expect(grid.placements[2]).toMatchObject({ index: 2, x: 0, y: CARD_HEIGHT + 1 })
  })

  it('держит название отдельной строкой в шапке', () => {
    const grid = buildCardGrid(lines(1), 72, -1)
    expect(grid.lines[0]).toBe(`┌${'─'.repeat(CARD_WIDTH - 2)}┐`)
    expect(grid.lines[1]).toContain('Card 1')
    expect(grid.lines[2]).toBe(`├${'─'.repeat(CARD_WIDTH - 2)}┤`)
    expect(grid.lines[CARD_HEIGHT - 1]).toBe(`└${'─'.repeat(CARD_WIDTH - 2)}┘`)
  })

  it('подсвечивает только шапку выбранной карточки', () => {
    const grid = buildCardGrid(lines(3), 72, 1)
    expect(grid.marks).toHaveLength(CARD_HEADER_ROWS)
    expect(grid.marks.map((mark) => mark.row)).toEqual([0, 1, 2])
    for (const mark of grid.marks) {
      expect(mark).toMatchObject({ from: CARD_WIDTH + 1, to: CARD_WIDTH + 1 + CARD_WIDTH })
      expect(mark.cls).toBeUndefined()
      expect(mark.style).toBeDefined()
    }
  })

  it('для пустого списка возвращает пустую сетку', () => {
    expect(buildCardGrid([], 72, -1)).toEqual({
      lines: [],
      marks: [],
      placements: [],
      width: 0,
      height: 0,
      columns: 0,
    })
  })
})
