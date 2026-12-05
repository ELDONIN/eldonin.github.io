import { describe, expect, it } from 'vitest'
import { createLauncher, resolveLauncherLayout } from './launcher'
import { createSettings } from './settings'
import type { AppContext, Program } from './types'

describe('launcher: сохранение вкладки', () => {
  it('по умолчанию открывает ARTS', () => {
    expect(createLauncher().serialize()).toEqual({ tab: 0 })
  })

  it('восстанавливает допустимую вкладку и отбрасывает неизвестную', () => {
    const launcher = createLauncher()
    launcher.restore({ tab: 2 })
    expect(launcher.serialize()).toEqual({ tab: 2 })

    launcher.restore({ tab: 999 })
    expect(launcher.serialize()).toEqual({ tab: 0 })

    launcher.restore({ tab: 'arts' })
    expect(launcher.serialize()).toEqual({ tab: 0 })
  })

  it('reset возвращает к ARTS', () => {
    const launcher = createLauncher()
    launcher.restore({ tab: 1 })
    launcher.reset()
    expect(launcher.serialize()).toEqual({ tab: 0 })
  })
})
describe('launcher: раскладка', () => {
  it('на десктопе сохраняет прежнюю панель и контент', () => {
    const layout = resolveLauncherLayout(120, 44)
    expect(layout.compact).toBe(false)
    expect(layout.contentX).toBe(46)
    expect(layout.contentOffsetCols).toBe(46)
    expect(layout.contentOffsetRows).toBe(0)
    expect(layout.contentWidth).toBe(72)
    expect(layout.tabs).toHaveLength(4)
    expect(layout.tabs[0]).toMatchObject({ row: 12, col: 0, width: 44, height: 5 })
  })

  it('на телефоне включает верхнюю полосу и вкладки влезают по ширине', () => {
    const layout = resolveLauncherLayout(48, 45)
    expect(layout.compact).toBe(true)
    expect(layout.contentX).toBe(1)
    expect(layout.contentWidth).toBe(46)
    expect(layout.contentOffsetRows).toBe(8)
    expect(layout.tabs).toHaveLength(4)
    for (const tab of layout.tabs) {
      expect(tab.row).toBe(4)
      expect(tab.height).toBe(3)
      expect(tab.col).toBeGreaterThanOrEqual(0)
      expect(tab.col + tab.width).toBeLessThanOrEqual(48)
    }
    const first = layout.tabs[0]
    const second = layout.tabs[1]
    expect(first).toBeDefined()
    expect(second).toBeDefined()
    if (first && second) {
      expect(second.col - (first.col + first.width)).toBeGreaterThan(1)
    }
  })

  it('на узком экране использует короткие подписи и не выходит за границы', () => {
    const layout = resolveLauncherLayout(32, 45)
    expect(layout.compact).toBe(true)
    expect(layout.tabs.every((tab) => tab.col + tab.width <= 32)).toBe(true)
  })

  it('в игре оставляет место под кнопку MENU', () => {
    const layout = resolveLauncherLayout(48, 45, true)
    expect(layout.menuRect).toMatchObject({ row: 4, col: 0, height: 3 })
    expect(layout.tabs[0]?.col).toBeGreaterThanOrEqual(9)
    const last = layout.tabs[3]
    expect(last).toBeDefined()
    if (last) {
      expect(last.col + last.width).toBeLessThanOrEqual(48)
    }
  })
})

function compactContext(): AppContext {
  return {
    terminal: {} as HTMLElement,
    programs: [],
    compact: true,
    contentOffsetCols: 0,
    contentOffsetRows: 0,
    viewportCols: 48,
    viewportRows: 45,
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

describe('launcher: compact render', () => {
  it('рисует верхнюю полосу и не выходит за ширину терминала', () => {
    const launcher = createLauncher()
    launcher.restore({ tab: 0 })
    const screen = launcher.render(compactContext(), createSettings())
    const lines = screen.rows.map((row) => row.segments.map((segment) => segment.text).join(''))
    expect(lines).toHaveLength(45)
    expect(lines[0]?.trim()).toBe('')
    expect(lines[1]).toContain('ASCII COLLECTION')
    expect(lines[2]?.trim()).toBe('¨'.repeat('ASCII COLLECTION'.length))
    expect(lines[3]).toBe('═'.repeat(48))
    expect(lines[5]).toContain('ARTS')
    expect(lines[7]).toBe('═'.repeat(48))
    expect(lines[44]?.trim()).toBe('')
    expect(lines[43]?.trim()).not.toBe('')
    expect(lines.every((line) => Array.from(line).length <= 48)).toBe(true)
    expect(screen.touchAction).toBe('none')
  })

  it('рисует все вкладки в компактном режиме без ошибок', () => {
    const launcher = createLauncher()
    const settings = createSettings()
    for (let tab = 0; tab < 4; tab += 1) {
      launcher.restore({ tab })
      const screen = launcher.render(compactContext(), settings)
      expect(screen.rows.length).toBe(45)
    }
  })

  it('GAMES рисует карточки игр обычным шрифтом', () => {
    const games: Program[] = [
      { id: 'render3d', label: 'Render 3D', createState: () => ({}) },
      { id: 'gameoflife', label: 'Game of Life', createState: () => ({}) },
      { id: 'snake', label: 'Snake', createState: () => ({}) },
    ]
    const launcher = createLauncher()
    launcher.restore({ tab: 1 })
    const screen = launcher.render({ ...compactContext(), programs: games }, createSettings())
    const lines = screen.rows.map((row) => row.segments.map((segment) => segment.text).join(''))
    expect(lines.join('\n')).toContain('Render 3D')
    expect(lines.join('\n')).toContain('Game of Life')
    expect(lines.join('\n')).toContain('Snake')
    expect(screen).not.toHaveProperty('layers')
  })

  it('SETTINGS рисует карточки разделов обычным шрифтом', () => {
    const launcher = createLauncher()
    launcher.restore({ tab: 2 })
    const screen = launcher.render(compactContext(), createSettings())
    const lines = screen.rows.map((row) => row.segments.map((segment) => segment.text).join(''))
    expect(lines.join('\n')).toContain('Color change')
    expect(lines.join('\n')).toContain('Reset data')
    expect(screen).not.toHaveProperty('layers')
  })

  it('рисует верхнюю полосу активной программы', () => {
    const launcher = createLauncher()
    const screen = launcher.renderCompactChrome({
      ...compactContext(),
      viewportRows: 41,
      contentOffsetRows: 4,
    })
    const lines = screen.map((row) => row.segments.map((segment) => segment.text).join(''))
    expect(lines).toHaveLength(8)
    expect(lines[2]?.trim()).toBe('¨'.repeat('ASCII COLLECTION'.length))
    expect(lines[3]).toBe('═'.repeat(48))
    expect(lines[5]).toContain('< MENU')
    expect(lines[5]).toContain('GAMES')
    expect(lines[7]).toBe('═'.repeat(48))
  })
})
