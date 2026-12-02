import { describe, expect, it } from 'vitest'
import { createSettings } from './settings'
import type { AppContext } from './types'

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
    setCursor() {},
  }
}

describe('settings: список разделов', () => {
  it('показывает Color change и Reset data и умеет открыть панель', () => {
    const settings = createSettings()
    const ctx = createContext()
    const view = settings.renderInline(ctx, { maxRows: 20, maxWidth: 80 })
    const text = view.lines.join('\n')
    expect(text).toContain('Color change')
    expect(text).toContain('Reset data')
    expect(settings.isBig()).toBe(true)

    settings.onKeyDown(ctx, key('ArrowDown'))
    settings.onKeyDown(ctx, key('Enter'))
    expect(settings.isBig()).toBe(false)
    expect(settings.renderInline(ctx, { maxRows: 20, maxWidth: 80 }).lines.length).toBeGreaterThan(
      0,
    )

    settings.close()
    expect(settings.isBig()).toBe(true)
  })

  it('wantsText ложно в списке разделов', () => {
    expect(createSettings().wantsText()).toBe(false)
  })

  it('сохраняет hover в списке разделов после возврата из панели', () => {
    const settings = createSettings()
    const ctx = createContext()
    settings.renderInline(ctx, { maxRows: 20, maxWidth: 80 })
    settings.setOrigin(0, 0)

    expect(settings.pointerMove(ctx, { row: 3, col: 2 })).toBe(true)
    const hovered = settings.renderInline(ctx, { maxRows: 20, maxWidth: 80 })
    expect(hovered.marks.some((mark) => mark.row === 3)).toBe(true)

    settings.onKeyDown(ctx, key('ArrowDown'))
    settings.onKeyDown(ctx, key('Enter'))
    settings.renderInline(ctx, { maxRows: 20, maxWidth: 80 })
    settings.close()

    const sections = settings.renderInline(ctx, { maxRows: 20, maxWidth: 80 })
    settings.setOrigin(0, 0)
    expect(settings.pointerMove(ctx, { row: 3, col: 2 })).toBe(true)
    const afterReturn = settings.renderInline(ctx, { maxRows: 20, maxWidth: 80 })
    expect(afterReturn.marks.some((mark) => mark.row === 3)).toBe(true)
    expect(sections.lines.join('\n')).toContain('Color change')
  })
})
