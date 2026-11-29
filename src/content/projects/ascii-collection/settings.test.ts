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
    contentOffsetCols: 0,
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
})
