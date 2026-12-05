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
    requestStlFile() {},
    setCursor() {},
  }
}

describe('settings: карточки разделов', () => {
  it('показывает Color change и Reset data и умеет открыть панель', () => {
    const settings = createSettings()
    const ctx = createContext()
    const view = settings.renderInline(ctx, { maxRows: 20, maxWidth: 80 })
    const text = view.lines.join('\n')
    expect(text).toContain('Color change')
    expect(text).toContain('Reset data')

    settings.onKeyDown(ctx, key('ArrowDown'))
    settings.onKeyDown(ctx, key('Enter'))
    expect(settings.renderInline(ctx, { maxRows: 20, maxWidth: 80 }).lines.length).toBeGreaterThan(
      0,
    )

    settings.close()
    expect(settings.renderInline(ctx, { maxRows: 20, maxWidth: 80 }).lines.join('\n')).toContain(
      'Color change',
    )
  })

  it('Reset data сразу спрашивает подтверждение удаления всех данных', () => {
    const settings = createSettings()
    const ctx = createContext()
    settings.renderInline(ctx, { maxRows: 20, maxWidth: 80 })
    settings.onKeyDown(ctx, key('ArrowDown'))
    settings.onKeyDown(ctx, key('ArrowDown'))
    settings.onKeyDown(ctx, key('Enter'))

    const view = settings.renderInline(ctx, { maxRows: 20, maxWidth: 80 })
    const text = view.lines.join('\n')
    expect(text).toContain('Reset data?')
    expect(text).toContain('Settings and saved progress will be deleted.')
    expect(text.indexOf('Reset data?')).toBeLessThan(
      text.indexOf('Settings and saved progress will be deleted.'),
    )
    expect(text).toContain('┌')
    expect(text).toContain('┐')
    expect(text).not.toContain('╔')
    const confirmHits = view.hits.filter((hit) => hit.action.kind === 'confirm')
    expect(confirmHits).toHaveLength(6)
    expect(new Set(confirmHits.map((hit) => hit.row)).size).toBe(3)
    expect(text).not.toContain('Current colors')
    expect(text).not.toContain('My combinations')
    expect(text).not.toContain('Game of Life')
    expect(text).not.toContain('Snake')

    settings.onKeyDown(ctx, key('n'))
    expect(settings.renderInline(ctx, { maxRows: 20, maxWidth: 80 }).lines.join('\n')).toContain(
      'Color change',
    )
  })

  it('wantsText ложно в списке разделов', () => {
    expect(createSettings().wantsText()).toBe(false)
  })

  it('сохраняет hover в списке разделов после возврата из панели', () => {
    const settings = createSettings()
    const ctx = createContext()
    settings.renderInline(ctx, { maxRows: 20, maxWidth: 80 })
    settings.setOrigin(0, 0)

    expect(settings.pointerMove(ctx, { row: 1, col: 2 })).toBe(true)
    const hovered = settings.renderInline(ctx, { maxRows: 20, maxWidth: 80 })
    expect(hovered.marks.some((mark) => mark.row === 1)).toBe(true)

    settings.onKeyDown(ctx, key('ArrowDown'))
    settings.onKeyDown(ctx, key('Enter'))
    settings.renderInline(ctx, { maxRows: 20, maxWidth: 80 })
    settings.close()

    const sections = settings.renderInline(ctx, { maxRows: 20, maxWidth: 80 })
    settings.setOrigin(0, 0)
    expect(settings.pointerMove(ctx, { row: 1, col: 2 })).toBe(true)
    const afterReturn = settings.renderInline(ctx, { maxRows: 20, maxWidth: 80 })
    expect(afterReturn.marks.some((mark) => mark.row === 1)).toBe(true)
    expect(sections.lines.join('\n')).toContain('Color change')
  })
})
