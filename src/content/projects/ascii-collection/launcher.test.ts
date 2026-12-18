import { describe, expect, it, vi } from 'vitest'
import { createLauncher, resolveLauncherLayout, type LauncherApi } from './launcher'
import { createSettings } from './settings'
import type { AppContext, PointerEventLike, Program, SettingsApi } from './types'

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
    expect(layout.contentOffsetRows).toBe(7)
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

  it('вкладки остаются по центру экрана', () => {
    const layout = resolveLauncherLayout(70, 45)
    const first = layout.tabs[0]
    const last = layout.tabs[3]
    expect(first).toBeDefined()
    expect(last).toBeDefined()
    if (first && last) {
      const left = first.col
      const right = 70 - (last.col + last.width)
      expect(Math.abs(left - right)).toBeLessThanOrEqual(1)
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

function desktopContext(): AppContext {
  return { ...compactContext(), compact: false, viewportCols: 120, viewportRows: 44 }
}

function screenText(launcher: LauncherApi, ctx: AppContext, settings: SettingsApi): string {
  return launcher
    .render(ctx, settings)
    .rows.map((row) => row.segments.map((segment) => segment.text).join(''))
    .join('\n')
}

function wheelEvent(deltaY: number, deltaMode = 0): PointerEventLike {
  return { button: 0, clientX: 0, clientY: 0, deltaY, deltaMode, preventDefault() {} }
}

function keyEvent(value: string, shiftKey = false): KeyboardEvent {
  return { key: value, shiftKey, repeat: false, preventDefault() {} } as KeyboardEvent
}

function drainTicks(launcher: LauncherApi, ctx: AppContext): number {
  let frames = 0
  while (launcher.tick(ctx, 0.016) && frames < 500) {
    frames += 1
  }
  return frames
}

describe('launcher: плавный скролл артов', () => {
  it('колесо двигает список плавно: есть промежуточные кадры и остановка', () => {
    const launcher = createLauncher()
    const ctx = desktopContext()
    const settings = createSettings()
    const before = screenText(launcher, ctx, settings)

    launcher.onWheel(ctx, wheelEvent(100))
    expect(launcher.tick(ctx, 0.016)).toBe(true)
    const mid = screenText(launcher, ctx, settings)
    expect(mid).not.toBe(before)

    const frames = drainTicks(launcher, ctx)
    expect(frames).toBeGreaterThan(0)
    const settled = screenText(launcher, ctx, settings)
    expect(mid).not.toBe(settled)
    // После остановки кадры ничего не меняют.
    expect(launcher.tick(ctx, 0.016)).toBe(false)
    expect(screenText(launcher, ctx, settings)).toBe(settled)
  })

  it('reduced motion: колесо переставляет список сразу, без анимации', () => {
    const launcher = createLauncher({ prefersReducedMotion: () => true })
    const ctx = desktopContext()
    const settings = createSettings()
    const before = screenText(launcher, ctx, settings)

    launcher.onWheel(ctx, wheelEvent(100))
    expect(launcher.tick(ctx, 0.016)).toBe(false)
    expect(screenText(launcher, ctx, settings)).not.toBe(before)
  })

  it('пробел и PageDown листают список, гася браузерный скролл', () => {
    const launcher = createLauncher()
    const ctx = desktopContext()
    const settings = createSettings()
    const before = screenText(launcher, ctx, settings)

    let prevented = 0
    launcher.onKeyDown(
      ctx,
      {
        key: ' ',
        shiftKey: false,
        preventDefault: () => {
          prevented += 1
        },
      } as KeyboardEvent,
      settings,
    )
    expect(prevented).toBe(1)
    expect(launcher.tick(ctx, 0.016)).toBe(true)
    drainTicks(launcher, ctx)
    expect(screenText(launcher, ctx, settings)).not.toBe(before)

    let pagePrevented = 0
    launcher.onKeyDown(
      ctx,
      {
        key: 'PageDown',
        shiftKey: false,
        preventDefault: () => {
          pagePrevented += 1
        },
      } as KeyboardEvent,
      settings,
    )
    expect(pagePrevented).toBe(1)

    launcher.onKeyDown(ctx, keyEvent('Home'), settings)
    drainTicks(launcher, ctx)
    expect(screenText(launcher, ctx, settings)).toBe(before)
  })

  it('End останавливается на нижней границе: PageDown дальше не двигает', () => {
    const launcher = createLauncher()
    const ctx = desktopContext()
    const settings = createSettings()
    screenText(launcher, ctx, settings)

    launcher.onKeyDown(ctx, keyEvent('End'), settings)
    drainTicks(launcher, ctx)
    const atEnd = screenText(launcher, ctx, settings)
    expect(atEnd).not.toBe('')

    launcher.onKeyDown(ctx, keyEvent('PageDown'), settings)
    expect(launcher.tick(ctx, 0.016)).toBe(false)
    expect(screenText(launcher, ctx, settings)).toBe(atEnd)
  })

  it('смена вкладки останавливает анимацию скролла', () => {
    const launcher = createLauncher()
    const ctx = desktopContext()
    const settings = createSettings()
    screenText(launcher, ctx, settings)
    launcher.onWheel(ctx, wheelEvent(100))
    expect(launcher.tick(ctx, 0.016)).toBe(true)
    launcher.openTab(ctx, 1)
    expect(launcher.tick(ctx, 0.016)).toBe(false)
  })
})

describe('launcher: compact render', () => {
  it('рисует верхнюю полосу и не выходит за ширину терминала', () => {
    const launcher = createLauncher()
    launcher.restore({ tab: 0 })
    const screen = launcher.render(compactContext(), createSettings())
    const lines = screen.rows.map((row) => row.segments.map((segment) => segment.text).join(''))
    expect(lines).toHaveLength(45)
    expect(lines[0]?.trim()).toBe('')
    expect(lines[1]).toContain(`╔${'═'.repeat(18)}╗`)
    expect(lines[2]).toContain('║ ASCII COLLECTION ║')
    expect(lines[3]).toContain(`╚${'═'.repeat(18)}╝`)
    // Между рамкой названия и пунктами меню нет отдельной разделительной полоски.
    expect(lines[3]).not.toBe('═'.repeat(48))
    expect(lines[4]).toContain('▄▄▄▄▄▄')
    expect(lines[5]).toContain('█ARTS█')
    expect(lines[6]).toContain('▀▀▀▀▀▀')
    // После блока вкладок нет двойной разделительной линии.
    expect(lines.every((line) => line !== '═'.repeat(48))).toBe(true)
    expect(lines[44]?.trim()).toBe('')
    expect(lines[43]?.trim()).not.toBe('')
    expect(lines.every((line) => Array.from(line).length <= 48)).toBe(true)
    expect(screen.touchAction).toBe('none')
  })

  it('выбранная вкладка инвертирует только текст, а hover — без обода', () => {
    const launcher = createLauncher()
    launcher.restore({ tab: 0 })
    const ctx = compactContext()
    vi.stubGlobal('getComputedStyle', () => ({
      paddingLeft: '0',
      paddingTop: '0',
    }))
    const terminal = {
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 480, height: 720 }),
    }
    const measureSpan = {
      getBoundingClientRect: () => ({ width: 10, height: 16 }),
    }
    const pointerCtx: AppContext = {
      ...ctx,
      terminal: terminal as unknown as HTMLElement,
      measureSpan: measureSpan as unknown as HTMLElement,
    }
    launcher.render(pointerCtx, createSettings())
    try {
      launcher.onPointerMove(pointerCtx, {
        button: 0,
        clientX: 145,
        clientY: 86,
        preventDefault() {},
      })
    } finally {
      vi.unstubAllGlobals()
    }
    const screen = launcher.render(pointerCtx, createSettings())
    const row = screen.rows[5]?.segments ?? []
    const text = row.map((segment) => segment.text).join('')
    const highlighted = row.filter((segment) => segment.cls === 'hl').map((segment) => segment.text)
    // Под курсором вкладка GAMES: инверсия только на её тексте, плашки нет.
    expect(text).toContain('█ARTS█')
    expect(text).not.toContain('█GAMES█')
    expect(text).not.toContain('▄')
    expect(highlighted).toEqual(['ARTS', 'GAMES'])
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

  it('рисует верхнюю полосу активной программы без кнопки MENU', () => {
    const launcher = createLauncher()
    const screen = launcher.renderCompactChrome({
      ...compactContext(),
      viewportRows: 41,
      contentOffsetRows: 4,
    })
    const lines = screen.map((row) => row.segments.map((segment) => segment.text).join(''))
    expect(lines).toHaveLength(7)
    expect(lines[0]?.trim()).toBe('')
    expect(lines[1]).toContain(`╔${'═'.repeat(18)}╗`)
    expect(lines[2]).toContain('║ ASCII COLLECTION ║')
    expect(lines[3]).toContain(`╚${'═'.repeat(18)}╝`)
    expect(lines[5]).toContain('GAMES')
    expect(lines.join('\n')).not.toContain('< MENU')
    expect(lines.every((line) => line !== '═'.repeat(48))).toBe(true)
  })
})
