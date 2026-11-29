import { describe, expect, it } from 'vitest'
import {
  countNeighbors,
  countPopulation,
  createGameOfLifeState,
  getBrushOffsets,
  restoreState,
} from './gameoflife'

describe('game of life: состояние и кисти', () => {
  it('восстанавливает поле и ограничивает кисть', () => {
    const state = restoreState({
      cols: 3,
      rows: 3,
      cells: [1, 0, 1, 0, 1, 0, 1, 0, 1],
      cursorX: 10.7,
      cursorY: -2,
      running: true,
      finished: true,
      generation: 4.9,
      brushSize: 99,
    })

    expect(state.cols).toBe(3)
    expect(state.rows).toBe(3)
    expect(state.cursorX).toBe(10)
    expect(state.cursorY).toBe(-2)
    expect(state.generation).toBe(4)
    expect(state.brushSize).toBe(9)
    expect(state.population).toBe(5)
  })

  it('игнорирует битое сохранение', () => {
    const fallback = restoreState('nope')
    expect(fallback).toEqual(createGameOfLifeState())
  })

  it('считает соседей на торе', () => {
    const state = {
      cols: 3,
      rows: 3,
      cells: [1, 1, 0, 1, 0, 1, 0, 1, 1],
    }
    expect(countNeighbors(state, 1, 1)).toBe(6)
    expect(countNeighbors(state, 0, 0)).toBe(5)
  })

  it('строит кисть-крестик и круг', () => {
    expect(getBrushOffsets(1, 0.5)).toEqual([[0, 0]])
    expect(getBrushOffsets(2, 0.5)).toHaveLength(7)
    const round = getBrushOffsets(4, 0.5)
    expect(round.length).toBeGreaterThan(7)
    expect(round).toContainEqual([0, 0])
  })

  it('считает население', () => {
    expect(countPopulation({ cells: [1, 0, 2, 0] })).toBe(2)
  })
})
