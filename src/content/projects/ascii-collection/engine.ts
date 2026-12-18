// Движок ASCII-коллекции: состояние, реестр программ, ввод и отрисовка.
// DOM/rAF/listeners живут в React-хосте (index.tsx), движок только считает экран.
import {
  DEFAULT_CONSOLE_COLORS,
  STORAGE_KEYS,
  STORAGE_PREFIX,
  clearStoragePrefix,
  concatRows,
  readStorageJson,
  removeStorageKey,
  textToRows,
  writeStorageJson,
} from './core'
import { createLauncher, resolveLauncherLayout } from './launcher'
import { STL_LIMITS, parseStl, stlTooLargeMessage } from './lib/stl'
import type { PointerEventLike, RectLike } from './types'
import { createArtViewProgram } from './programs/arts'
import { createGameOfLifeProgram } from './programs/gameoflife'
import { createRender3DProgram } from './programs/render3d'
import { createSnakeProgram } from './programs/snake'
import { createSettings } from './settings'
import type {
  AppContext,
  ConsoleColors,
  CursorKind,
  GridScreen,
  MeshImportResult,
  Program,
  ProgramOutput,
  Row,
  TerminalMeasure,
} from './types'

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
  viewportCols: number
  viewportRows: number
  charAspect: number
  lastTimestamp: number
  programs: Record<string, object>
}

export interface AsciiEngineOptions {
  root: HTMLElement
  terminal: HTMLElement
  measureSpan: HTMLElement | null
  onCursor: (cursor: CursorKind) => void
  /** React-хост открывает системный выбор файла: движок не работает с DOM-инпутом. */
  onRequestStlFile?: () => void
  /** Пользователь просит уменьшить движение: плавный скролл выключается. */
  prefersReducedMotion?: () => boolean
}

export interface AsciiEngine {
  resize(viewportCols: number, viewportRows: number, charAspect: number): void
  frame(timestamp: number): void
  keyDown(event: KeyboardEvent): void
  pointerDown(event: PointerEvent): void
  pointerMove(event: PointerEvent): void
  pointerUp(event: PointerEvent): void
  wheel(event: WheelEvent): void
  doubleClick(event: MouseEvent): void
  importStl(file: File): Promise<MeshImportResult>
  getScreen(): ProgramOutput
  subscribe(listener: () => void): () => void
  destroy(): void
}

interface LegacyUiState {
  mode?: 'render' | 'menu'
  menuIndex?: number
  sliderIndex?: number
  settingsVisible?: boolean
  currentFigureId?: unknown
}

export function createAsciiEngine(options: AsciiEngineOptions): AsciiEngine {
  const { root, terminal, measureSpan, onCursor, onRequestStlFile } = options
  const registry = createProgramRegistry([
    createRender3DProgram(),
    createGameOfLifeProgram(),
    createSnakeProgram(),
    createArtViewProgram(),
  ])
  const state = createAppState(registry.list)
  const measure: TerminalMeasure = {
    terminal,
    measureSpan,
    get contentOffsetCols() {
      const program = getActiveProgram()
      return program && !program.fullscreen ? getLayout().contentOffsetCols : 0
    },
    get contentOffsetRows() {
      const program = getActiveProgram()
      return program && !program.fullscreen ? getLayout().contentOffsetRows : 0
    },
  }
  const ctx = createAppContext()
  const settings = createSettings()
  const launcher = createLauncher({ prefersReducedMotion: options.prefersReducedMotion })
  const listeners = new Set<() => void>()
  let screen: ProgramOutput = { kind: 'text', lines: [] }
  let screenKey = ''

  function getLayout(): ReturnType<typeof resolveLauncherLayout> {
    return resolveLauncherLayout(state.viewportCols, state.viewportRows)
  }

  loadPersistedSettings()
  renderScreen()

  function notify(): void {
    listeners.forEach((listener) => {
      listener()
    })
  }

  function publish(next: ProgramOutput): void {
    const nextKey = serializeScreen(next)
    if (nextKey === screenKey) return
    screenKey = nextKey
    screen = next
    notify()
  }

  function resize(viewportCols: number, viewportRows: number, charAspect: number): void {
    state.viewportCols = viewportCols
    state.viewportRows = viewportRows
    state.charAspect = charAspect
    renderScreen()
  }

  function frame(timestamp: number): void {
    const activeProgram = getActiveProgram()
    // Программа без тика (просмотр арта) кадры не использует.
    if (activeProgram && !activeProgram.tick) return

    const deltaSeconds = state.lastTimestamp
      ? Math.min(0.05, (timestamp - state.lastTimestamp) / 1000)
      : 0.016
    state.lastTimestamp = timestamp

    if (activeProgram?.tick) {
      activeProgram.tick(getProgramState(activeProgram.id), ctx, timestamp, deltaSeconds)
      renderScreen()
      return
    }

    // В меню кадры нужны только плавному скроллу списка артов.
    if (launcher.tick(ctx, deltaSeconds)) {
      renderScreen()
    }
  }

  function createAppContext(): AppContext {
    return {
      terminal,
      programs: registry.list,
      get compact() {
        return getLayout().compact
      },
      // Запущенная игра занимает контентную область: на десктопе справа от панели,
      // в компактном режиме — под верхней полосой.
      get contentOffsetCols() {
        const program = getActiveProgram()
        return program && !program.fullscreen ? getLayout().contentOffsetCols : 0
      },
      get contentOffsetRows() {
        const program = getActiveProgram()
        return program && !program.fullscreen ? getLayout().contentOffsetRows : 0
      },
      get viewportCols() {
        return Math.max(1, state.viewportCols - ctx.contentOffsetCols)
      },
      get viewportRows() {
        return Math.max(1, state.viewportRows - ctx.contentOffsetRows)
      },
      get charAspect() {
        return state.charAspect
      },
      get measureSpan() {
        return measureSpan
      },
      setActiveProgram(programId: string | null) {
        state.activeProgramId = programId !== null && registry.byId[programId] ? programId : null
      },
      openProgram(programId: string, args: readonly unknown[] = []) {
        const program = registry.byId[programId]
        if (!program) {
          return
        }
        ctx.setCursor('default')
        state.lastTimestamp = 0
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
        state.lastTimestamp = 0
        ctx.persistUiState()
      },
      resetData,
      persistProgramState,
      persistUiState,
      persistConsoleSettings,
      getConsoleColors,
      applyConsoleColors,
      setCursor: onCursor,
      requestStlFile() {
        onRequestStlFile?.()
      },
    }
  }

  function renderScreen(): void {
    const activeProgram = getActiveProgram()
    if (!activeProgram) {
      publish(launcher.render(ctx, settings))
      return
    }

    const output = activeProgram.render?.(getProgramState(activeProgram.id), ctx)
    if (!output) return
    if (activeProgram.fullscreen) {
      publish(output)
      return
    }

    const bodyRows: readonly Row[] =
      output.kind === 'grid' ? output.rows : output.kind === 'text' ? textToRows(output.lines) : []
    const layout = getLayout()
    const touchAction = output.kind === 'grid' ? output.touchAction : undefined

    if (layout.compact) {
      // В компактном режиме верхняя полоса занимает первые строки, вывод игры идёт ниже.
      const chrome = launcher.renderCompactChrome(ctx)
      const next: GridScreen = { kind: 'grid', rows: [...chrome, ...bodyRows], touchAction }
      publish(next)
      return
    }

    // Слева панель вкладок, справа вывод игры построчно.
    const side = launcher.renderSidebar(ctx)
    const rows: Row[] = side.map((row, index) => {
      const bodyRow = bodyRows[index]
      return bodyRow ? concatRows(row, bodyRow) : row
    })
    const next: GridScreen = { kind: 'grid', rows, touchAction }
    publish(next)
  }

  // Загрузка STL: файл читает и разбирает движок, программа получает модель или ошибку.
  async function importStl(file: File): Promise<MeshImportResult> {
    const program = registry.byId['render3d']
    if (!program?.importMesh) {
      return { ok: false, error: 'STL IMPORT IS NOT AVAILABLE' }
    }

    let result: MeshImportResult
    if (file.size > STL_LIMITS.maxBytes) {
      result = { ok: false, error: stlTooLargeMessage() }
    } else {
      const parsed = parseStl(await file.arrayBuffer())
      result = parsed.ok ? { ok: true, model: { fileName: file.name, ...parsed.mesh } } : parsed
    }

    // Ошибку тоже показываем в Render3D: пользователь остаётся в контексте загрузки.
    state.activeProgramId = 'render3d'
    program.importMesh(getProgramState('render3d'), ctx, result)
    persistProgramState('render3d')
    persistUiState()
    renderScreen()
    return result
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
    const activeProgram = getActiveProgram()
    if (!activeProgram) {
      launcher.onPointerDown(ctx, withTerminalTarget(event), settings)
      renderScreen()
      return
    }

    if (!activeProgram.fullscreen && event.button === 0) {
      const chromeHit = launcher.hitChrome(ctx, withTerminalTarget(event))
      if (chromeHit) {
        ctx.leaveProgram()
        launcher.openTab(ctx, chromeHit.index)
        ctx.setCursor('default')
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

    if (!activeProgram.fullscreen) {
      const chrome = launcher.onChromePointerMove(ctx, withTerminalTarget(event))
      if (chrome.hit) {
        ctx.setCursor('pointer')
        if (chrome.changed) {
          renderScreen()
        }
        return
      }
      if (chrome.changed) {
        renderScreen()
      }
    }

    if (typeof activeProgram.onPointerMove !== 'function') {
      return
    }

    activeProgram.onPointerMove(getProgramState(activeProgram.id), ctx, withTerminalTarget(event))
    renderScreen()
  }

  function onPointerUp(event: PointerEvent): void {
    const activeProgram = getActiveProgram()
    if (!activeProgram) {
      launcher.onPointerUp(ctx, withTerminalTarget(event))
      renderScreen()
      return
    }
    if (typeof activeProgram.onPointerUp !== 'function') {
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
    const charWidth = measure.measureSpan?.getBoundingClientRect().width ?? 0
    const charHeight = measure.measureSpan?.getBoundingClientRect().height ?? 0
    const offsetX = charWidth * ctx.contentOffsetCols
    const offsetY = charHeight * ctx.contentOffsetRows
    return {
      left: rect.left + offsetX,
      top: rect.top + offsetY,
      width: rect.width - offsetX,
      height: rect.height - offsetY,
      right: rect.right,
      bottom: rect.bottom,
    }
  }

  function withTerminalTarget(event: PointerEvent | WheelEvent | MouseEvent): MainPointerEvent {
    const target =
      ctx.contentOffsetCols || ctx.contentOffsetRows
        ? { getBoundingClientRect: getTargetRect }
        : terminal
    return {
      button: event.button,
      clientX: event.clientX,
      clientY: event.clientY,
      currentTarget: target,
      deltaY: 'deltaY' in event ? event.deltaY : 0,
      deltaMode: 'deltaMode' in event ? event.deltaMode : 0,
      pointerId: 'pointerId' in event ? event.pointerId : undefined,
      pointerType: 'pointerType' in event ? event.pointerType : undefined,
      preventDefault() {
        event.preventDefault()
      },
      target,
    }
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
      viewportCols: 120,
      viewportRows: 44,
      charAspect: 0.5,
      lastTimestamp: 0,
      programs: programStates,
    }
  }

  return {
    resize,
    frame,
    keyDown: onKeyDown,
    pointerDown: onPointerDown,
    pointerMove: onPointerMove,
    pointerUp: onPointerUp,
    wheel: onWheel,
    doubleClick: onDoubleClick,
    importStl,
    getScreen: () => screen,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    destroy() {
      listeners.clear()
    },
  }
}

function serializeScreen(screen: ProgramOutput): string {
  return JSON.stringify(screen)
}
