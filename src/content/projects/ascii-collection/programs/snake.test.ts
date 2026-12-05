import { describe, expect, it } from 'vitest'
import { createSnakeProgram } from './snake'
import type { AppContext } from '../types'

interface SnakeView {
  cols: number
  rows: number
  snake: { x: number; y: number }[]
  direction: string
  pendingDirection: string
}

function key(value: string): KeyboardEvent {
  return { key: value, preventDefault() {} } as KeyboardEvent
}

function createContext(): AppContext {
  return {
    terminal: {} as HTMLPreElement,
    programs: [],
    compact: false,
    contentOffsetCols: 0,
    contentOffsetRows: 0,
    viewportCols: 120,
    viewportRows: 44,
    charAspect: 0.5,
    measureSpan: null,
    setActiveProgram() {},
    openProgram() {},
    leaveProgram() {},
    returnToMenu() {},
    resetData() {},
    persistProgramState() {},
    persistUiState() {},
    persistConsoleSettings() {},
    getConsoleColors: () => ({ text: '#ffffff', background: '#000000' }),
    applyConsoleColors() {},
    requestStlFile() {},
    setCursor() {},
  }
}

describe('snake: состояние и ввод', () => {
  it('стартует на доске и реагирует на стрелку', () => {
    const program = createSnakeProgram()
    const ctx = createContext()
    const state = program.createState()
    program.enter?.(state, ctx)
    const view = state as unknown as SnakeView
    expect(view.cols).toBeGreaterThan(0)
    expect(view.snake).toHaveLength(3)

    program.onKeyDown?.(state, ctx, key('ArrowDown'))
    expect(view.pendingDirection).toBe('down')
  })

  it('восстанавливает сохранение и отбрасывает битые точки', () => {
    const program = createSnakeProgram()
    const restored = program.restoreState?.(
      {
        cols: 20,
        rows: 10,
        snake: [
          { x: 2, y: 3 },
          { x: 'bad', y: 1 },
        ],
        direction: 'up',
        pendingDirection: 'left',
        food: { x: 1, y: 1 },
        score: 4,
        bestScore: 7,
        running: true,
        gameOver: false,
        won: false,
      },
      {},
    ) as unknown as SnakeView

    expect(restored.cols).toBe(20)
    expect(restored.snake).toEqual([{ x: 2, y: 3 }])
    expect(restored.direction).toBe('up')
    expect(restored.pendingDirection).toBe('left')

    const fallback = program.restoreState?.({ direction: 'diagonal' }, {}) as unknown as SnakeView
    expect(fallback.direction).toBe('right')
  })
})
