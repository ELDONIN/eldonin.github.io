// Точка входа ASCII-коллекции: состояние приложения, реестр программ, ввод и отрисовка.
import {
  DEFAULT_CONSOLE_COLORS,
  FONT_CHAR_HEIGHT,
  STORAGE_KEYS,
  STORAGE_PREFIX,
  clearStoragePrefix,
  readStorageJson,
  textToHtml,
  removeStorageKey,
  writeStorageJson,
} from './core'
import { CONTENT_COLS, createLauncher } from './launcher'
import type { PointerEventLike } from './types'
import { createArtViewProgram } from './programs/arts'
import { createGameOfLifeProgram } from './programs/gameoflife'
import { createRender3DProgram } from './programs/render3d'
import { createSnakeProgram } from './programs/snake'
import { createSettings } from './settings'
import type { AppContext, ConsoleColors, Program, ProgramOutput } from './types'

interface RectLike {
  left: number
  top: number
  width: number
  height: number
  right: number
  bottom: number
}

interface MainPointerEvent extends PointerEventLike {
  currentTarget: { getBoundingClientRect(): RectLike }
  target: { getBoundingClientRect(): RectLike }
}

interface ProgramRegistry {
  list: Program[]
  byId: Record<string, Program>
}

interface AppState {
  activeProgramId: string | null
  lastLauncherHtml: string | null
  viewportCols: number
  viewportRows: number
  charAspect: number
  animationFrame: number
  lastTimestamp: number
  measureSpan: HTMLSpanElement | null
  programs: Record<string, object>
}

interface LegacyUiState {
  mode?: 'render' | 'menu'
  menuIndex?: number
  sliderIndex?: number
  settingsVisible?: boolean
  currentFigureId?: unknown
}

export function mountAsciiCollection(root: HTMLElement, terminal: HTMLPreElement): () => void {
  const registry = createProgramRegistry([
    createRender3DProgram() as Program,
    createGameOfLifeProgram() as Program,
    createSnakeProgram(),
    createArtViewProgram(),
  ])
  const state = createAppState(registry.list)
  const ctx = createAppContext()
  const settings = createSettings()
  const launcher = createLauncher()

  boot()

  function boot() {
    loadPersistedSettings()
    terminal.tabIndex = 0
    terminal.setAttribute('role', 'application')
    terminal.setAttribute('aria-label', 'ASCII Collection')
    terminal.addEventListener('contextmenu', preventContextMenu)
    terminal.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    terminal.addEventListener('wheel', onWheel, { passive: false })
    terminal.addEventListener('dblclick', onDoubleClick)
    // Клавиши слушаем только у самого терминала: страница и соседние блоки
    // не должны реагировать на ввод, пока фокус вне проекта.
    terminal.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', handleResize)
    createMeasureNode()
    handleResize()
    waitForFont()
    renderScreen()
    // eslint-disable-next-line no-restricted-syntax -- legacy rAF-цикл ASCII: миграция на CanvasHost в ROADMAP
    state.animationFrame = requestAnimationFrame(tick)
    terminal.focus()
  }

  function createAppContext(): AppContext {
    return {
      terminal,
      programs: registry.list,
      // Запущенная игра занимает правую область: слева остаётся панель вкладок.
      get contentOffsetCols() {
        const program = getActiveProgram()
        return program && !program.fullscreen ? CONTENT_COLS : 0
      },
      get viewportCols() {
        return Math.max(52, state.viewportCols - ctx.contentOffsetCols)
      },
      get viewportRows() {
        return state.viewportRows
      },
      get charAspect() {
        return state.charAspect
      },
      get measureSpan() {
        return state.measureSpan
      },
      setActiveProgram(programId: string | null) {
        state.activeProgramId = programId !== null && registry.byId[programId] ? programId : null
      },
      openProgram(programId: string, args: readonly unknown[] = []) {
        const program = registry.byId[programId]
        if (!program) {
          return
        }
        terminal.style.cursor = 'default'
        program.enter?.(getProgramState(programId), ctx, args)
      },
      // Выход из игры при клике по панели вкладок.
      leaveProgram() {
        const program = getActiveProgram()
        if (program) {
          program.leave?.(getProgramState(program.id), ctx)
        }
        ctx.returnToMenu()
      },
      returnToMenu() {
        state.activeProgramId = null
        state.lastLauncherHtml = null
        ctx.persistUiState()
      },
      resetData,
      persistProgramState,
      persistUiState,
      persistConsoleSettings,
      getConsoleColors,
      applyConsoleColors,
    }
  }

  function createMeasureNode(): void {
    const span = document.createElement('span')
    span.textContent = 'M'
    span.style.position = 'absolute'
    span.style.visibility = 'hidden'
    span.style.pointerEvents = 'none'
    span.style.whiteSpace = 'pre'
    root.appendChild(span)
    state.measureSpan = span
    syncMeasureSpan()
  }

  function syncMeasureSpan(): void {
    const span = state.measureSpan
    if (!span) return
    const style = getComputedStyle(terminal)
    span.style.fontFamily = style.fontFamily
    span.style.fontSize = style.fontSize
    span.style.lineHeight = style.lineHeight
  }

  function waitForFont(): void {
    const refresh = () => {
      handleResize()
    }
    document.fonts
      .load('16px "IBM VGA 8x16"')
      .then(refresh)
      .catch(() => {})
    document.fonts.ready.then(refresh).catch(() => {})
  }

  function handleResize(): void {
    const span = state.measureSpan
    if (!span) {
      return
    }

    // Шрифт терминала всегда 16px: сетка и знакоместо считаются по 8x16.
    terminal.style.fontSize = `${String(FONT_CHAR_HEIGHT)}px`
    terminal.style.lineHeight = `${String(FONT_CHAR_HEIGHT)}px`
    syncMeasureSpan()

    const style = getComputedStyle(terminal)
    const charRect = span.getBoundingClientRect()
    const rect = terminal.getBoundingClientRect()
    const paddingX = Number.parseFloat(style.paddingLeft) + Number.parseFloat(style.paddingRight)
    const paddingY = Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom)
    const charWidth = Math.max(1, charRect.width)
    const charHeight = Math.max(1, charRect.height)
    const contentWidth = Math.max(0, rect.width - paddingX)
    const contentHeight = Math.max(0, rect.height - paddingY)
    // Минимальный размер экрана защищает обычные экраны от слишком маленького окна.
    state.viewportCols = Math.max(52, Math.floor(contentWidth / charWidth))
    state.viewportRows = Math.max(26, Math.floor(contentHeight / charHeight))
    state.charAspect = charWidth / charHeight
    state.lastLauncherHtml = null
    renderScreen()
  }

  function tick(timestamp: number): void {
    const deltaSeconds = state.lastTimestamp
      ? Math.min(0.05, (timestamp - state.lastTimestamp) / 1000)
      : 0.016
    state.lastTimestamp = timestamp
    const activeProgram = getActiveProgram()
    if (activeProgram) {
      activeProgram.tick?.(getProgramState(activeProgram.id), ctx, timestamp, deltaSeconds)
    }
    renderScreen()
    // eslint-disable-next-line no-restricted-syntax -- legacy rAF-цикл ASCII: миграция на CanvasHost в ROADMAP
    state.animationFrame = requestAnimationFrame(tick)
  }

  function renderScreen(): void {
    const activeProgram = getActiveProgram()
    if (!activeProgram) {
      // Главная перерисовывается только при изменении картинки, чтобы не пересоздавать DOM каждый кадр.
      const html = launcher.render(ctx, settings)
      if (html !== state.lastLauncherHtml) {
        terminal.innerHTML = html
        state.lastLauncherHtml = html
      }
      return
    }

    state.lastLauncherHtml = null
    const output: ProgramOutput | undefined = activeProgram.render?.(
      getProgramState(activeProgram.id),
      ctx,
    )
    if (!output) return
    if (activeProgram.fullscreen) {
      if (output.format === 'html') {
        terminal.innerHTML = output.content
      } else {
        terminal.textContent = output.content
      }
      return
    }

    // Слева панель вкладок, справа вывод игры построчно.
    const body = (
      output.format === 'html'
        ? output.content
        : output.content.split('\n').map(textToHtml).join('\n')
    ).split('\n')
    const side = launcher.renderSidebar(ctx)
    terminal.innerHTML = side.map((row, index) => row + (body[index] || '')).join('\n')
  }

  function onKeyDown(event: KeyboardEvent): void {
    const activeProgram = getActiveProgram()
    if (activeProgram) {
      activeProgram.onKeyDown?.(getProgramState(activeProgram.id), ctx, event)
      renderScreen()
      return
    }

    launcher.onKeyDown(ctx, event, settings)
    renderScreen()
  }

  function onPointerDown(event: PointerEvent): void {
    terminal.focus()
    const activeProgram = getActiveProgram()
    if (!activeProgram) {
      launcher.onPointerDown(ctx, withTerminalTarget(event), settings)
      renderScreen()
      return
    }

    if (!activeProgram.fullscreen && event.button === 0) {
      const tab = launcher.hitSidebar(ctx, event)
      if (tab >= 0) {
        ctx.leaveProgram()
        launcher.openTab(ctx, tab)
        terminal.style.cursor = 'default'
        renderScreen()
        return
      }
    }

    if (typeof activeProgram.onPointerDown !== 'function') {
      return
    }

    activeProgram.onPointerDown(getProgramState(activeProgram.id), ctx, withTerminalTarget(event))
    renderScreen()
  }

  function onPointerMove(event: PointerEvent): void {
    const activeProgram = getActiveProgram()
    if (!activeProgram) {
      launcher.onPointerMove(ctx, withTerminalTarget(event))
      renderScreen()
      return
    }

    if (typeof activeProgram.onPointerMove !== 'function') {
      return
    }

    if (!activeProgram.fullscreen && launcher.hitSidebar(ctx, event) >= 0) {
      terminal.style.cursor = 'pointer'
      return
    }

    activeProgram.onPointerMove(getProgramState(activeProgram.id), ctx, withTerminalTarget(event))
    renderScreen()
  }

  function onPointerUp(event: PointerEvent): void {
    const activeProgram = getActiveProgram()
    if (!activeProgram || typeof activeProgram.onPointerUp !== 'function') {
      return
    }

    activeProgram.onPointerUp(getProgramState(activeProgram.id), ctx, withTerminalTarget(event))
    renderScreen()
  }

  function onWheel(event: WheelEvent): void {
    const activeProgram = getActiveProgram()
    if (!activeProgram) {
      launcher.onWheel(ctx, withTerminalTarget(event))
      renderScreen()
      return
    }

    if (typeof activeProgram.onWheel !== 'function') {
      return
    }

    activeProgram.onWheel(getProgramState(activeProgram.id), ctx, withTerminalTarget(event))
    renderScreen()
  }

  function onDoubleClick(event: MouseEvent): void {
    const activeProgram = getActiveProgram()
    if (!activeProgram || typeof activeProgram.onDoubleClick !== 'function') {
      return
    }

    activeProgram.onDoubleClick(getProgramState(activeProgram.id), ctx, withTerminalTarget(event))
    renderScreen()
  }

  // Область, на которую опираются игры (дуга вращения): при запущенной игре это правая часть терминала.
  function getTargetRect(): RectLike {
    const rect = terminal.getBoundingClientRect()
    const offset = (state.measureSpan?.getBoundingClientRect().width ?? 0) * ctx.contentOffsetCols
    return {
      left: rect.left + offset,
      top: rect.top,
      width: rect.width - offset,
      height: rect.height,
      right: rect.right,
      bottom: rect.bottom,
    }
  }

  function withTerminalTarget(event: PointerEvent | WheelEvent | MouseEvent): MainPointerEvent {
    const target = ctx.contentOffsetCols ? { getBoundingClientRect: getTargetRect } : terminal
    return {
      button: event.button,
      clientX: event.clientX,
      clientY: event.clientY,
      currentTarget: target,
      deltaY: 'deltaY' in event ? event.deltaY : 0,
      preventDefault() {
        event.preventDefault()
      },
      target,
    }
  }

  function preventContextMenu(event: Event): void {
    event.preventDefault()
  }

  function getActiveProgram(): Program | null {
    return state.activeProgramId ? (registry.byId[state.activeProgramId] ?? null) : null
  }

  function getProgramState(programId: string): object {
    return state.programs[programId] ?? {}
  }

  function loadPersistedSettings(): void {
    loadConsoleSettings()
    loadProgramStates()
    loadUiState()
  }

  function isConsoleColors(value: unknown): value is ConsoleColors {
    if (typeof value !== 'object' || value === null) return false
    const colors = value as Record<string, unknown>
    return typeof colors.text === 'string' && typeof colors.background === 'string'
  }

  function loadConsoleSettings(): void {
    const storedConsole = readStorageJson(STORAGE_KEYS.console)
    if (isConsoleColors(storedConsole)) {
      applyConsoleColors(storedConsole.text, storedConsole.background)
    }
  }

  function loadProgramStates(): void {
    registry.list.forEach((program) => {
      if (program.restoreState === undefined) {
        return
      }
      const storageKey = STORAGE_KEYS[program.id as keyof typeof STORAGE_KEYS]
      const savedState = storageKey ? readStorageJson(storageKey) : null
      const legacyState = getLegacyProgramState(program.id)
      const initialState = savedState ?? legacyState.savedState ?? null
      state.programs[program.id] = program.restoreState(initialState, legacyState)
    })
  }

  function getLegacyProgramState(programId: string): {
    legacyFigureSettings?: unknown
    savedState?: LegacyUiState | null
  } {
    if (programId === 'render3d') {
      const storedUi = readStorageJson(STORAGE_KEYS.ui)
      const storedFigures = readStorageJson(STORAGE_KEYS.figures)
      const ui =
        typeof storedUi === 'object' && storedUi !== null
          ? (storedUi as Record<string, unknown>)
          : null
      return {
        legacyFigureSettings: storedFigures,
        savedState: ui
          ? {
              mode: ui.mode === 'render' ? 'render' : ui.mode === 'menu' ? 'menu' : undefined,
              menuIndex: typeof ui.menuIndex === 'number' ? ui.menuIndex : undefined,
              sliderIndex: typeof ui.sliderIndex === 'number' ? ui.sliderIndex : undefined,
              settingsVisible:
                typeof ui.settingsVisible === 'boolean' ? ui.settingsVisible : undefined,
              currentFigureId: ui.currentFigureId,
            }
          : null,
      }
    }

    return {}
  }

  function loadUiState(): void {
    launcher.restore(readStorageJson(STORAGE_KEYS.ui))
    state.activeProgramId = null
  }

  function persistProgramState(programId: string): void {
    const program = registry.byId[programId]
    const storageKey = STORAGE_KEYS[programId as keyof typeof STORAGE_KEYS]
    if (!program || !storageKey) {
      return
    }

    const programState = getProgramState(programId)
    const payload = program.serializeState?.(programState) ?? programState
    writeStorageJson(storageKey, payload)
  }

  function persistUiState(): void {
    writeStorageJson(STORAGE_KEYS.ui, launcher.serialize())
  }

  function persistConsoleSettings(): void {
    writeStorageJson(STORAGE_KEYS.console, getConsoleColors())
  }

  function getConsoleColors(): ConsoleColors {
    const styles = getComputedStyle(root)
    return {
      text: styles.getPropertyValue('--text').trim(),
      background: styles.getPropertyValue('--bg').trim(),
    }
  }

  function applyConsoleColors(text: string, background: string): void {
    root.style.setProperty('--text', text)
    root.style.setProperty('--bg', background)
  }

  // ---------- reset ----------

  function resetData(scope: string): void {
    if (scope === 'all') {
      clearStoragePrefix(STORAGE_PREFIX)
      applyConsoleColors(DEFAULT_CONSOLE_COLORS.text, DEFAULT_CONSOLE_COLORS.background)
      registry.list.forEach(resetProgramState)
      launcher.reset()
      return
    }

    if (scope === 'console') {
      removeStorageKey(STORAGE_KEYS.console)
      applyConsoleColors(DEFAULT_CONSOLE_COLORS.text, DEFAULT_CONSOLE_COLORS.background)
      return
    }

    if (scope === 'schemes') {
      removeStorageKey(STORAGE_KEYS.schemes)
      return
    }

    const program = registry.byId[scope]
    if (!program) {
      return
    }

    const storageKey = STORAGE_KEYS[program.id as keyof typeof STORAGE_KEYS]
    if (storageKey) removeStorageKey(storageKey)
    if (program.id === 'render3d') {
      removeStorageKey(STORAGE_KEYS.figures)
    }
    resetProgramState(program)
  }

  // Только программы с сохраняемым состоянием: у остальных (просмотр арта) нечего сбрасывать,
  // а замена состояния активной программы сломала бы текущий экран.
  function resetProgramState(program: Program): void {
    if (!STORAGE_KEYS[program.id as keyof typeof STORAGE_KEYS]) {
      return
    }

    state.programs[program.id] = program.restoreState
      ? program.restoreState(null, {})
      : program.createState()
  }

  // ---------- registry and app state ----------

  function createProgramRegistry(programs: Program[]): ProgramRegistry {
    const byId: Record<string, Program> = {}
    programs.forEach((program) => {
      byId[program.id] = program
    })
    return { list: programs, byId }
  }

  function createAppState(programs: Program[]): AppState {
    const programStates: Record<string, object> = {}
    programs.forEach((program) => {
      programStates[program.id] = program.createState()
    })

    return {
      activeProgramId: null,
      lastLauncherHtml: null,
      viewportCols: 120,
      viewportRows: 44,
      charAspect: 0.5,
      animationFrame: 0,
      lastTimestamp: 0,
      measureSpan: null,
      programs: programStates,
    }
  }

  return function destroy(): void {
    cancelAnimationFrame(state.animationFrame)
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerUp)
    terminal.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('resize', handleResize)
    terminal.removeEventListener('contextmenu', preventContextMenu)
    terminal.removeEventListener('pointerdown', onPointerDown)
    terminal.removeEventListener('wheel', onWheel)
    terminal.removeEventListener('dblclick', onDoubleClick)
    if (state.measureSpan) {
      state.measureSpan.remove()
    }
  }
}
