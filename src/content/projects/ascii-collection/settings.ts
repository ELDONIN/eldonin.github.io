import { buildHintText, buildTable, composeView, stepIndex } from './core'
import { createColorPanel } from './programs/color'
import { createResetPanel } from './programs/reset'
import type {
  AnyPanel,
  AppContext,
  Hit,
  HitAction,
  Mark,
  PanelApi,
  PanelResult,
  SettingsApi,
  TerminalCell,
} from './types'

// Настройки: Color change и Reset data. Показываются только во вкладке SETTINGS главной
// страницы (renderInline): подсветка пункта под мышью или выбранного стрелками, выбор мышью.

const SECTION_WIDTH = 22

interface SettingsState {
  view: number | null
  index: number
  kbd: boolean
  hover: HitAction | null
  origin: { row: number; col: number }
  hits: Hit<HitAction>[]
  panelStates: object[]
}

export function createSettings(): SettingsApi {
  const panels: AnyPanel[] = [createColorPanel(), createResetPanel()]
  const state: SettingsState = {
    view: null, // null - список разделов, иначе индекс панели
    index: 0,
    kbd: false, // выбор стрелками виден, пока мышь не сдвинули
    hover: null, // action под мышью
    origin: { row: 0, col: 0 }, // где на экране левый верхний угол содержимого
    hits: [],
    panelStates: panels.map((panel) => panel.createState()),
  }

  function resetView(): void {
    state.view = null
    state.hover = null
    state.kbd = false
    state.hits = []
  }

  // Вернуться к списку разделов (при смене вкладки).
  function close(): void {
    resetView()
  }

  function enterPanel(index: number, ctx: AppContext): void {
    const panel = panels[index]
    const panelState = state.panelStates[index]
    if (!panel || panelState === undefined) return
    state.index = index
    state.view = index
    state.hover = null
    panel.enter(panelState, ctx)
  }

  function back(): void {
    state.view = null
    state.hover = null
    state.hits = []
  }

  function sectionsView(): PanelResult {
    const labels = panels.map((panel) => panel.label)
    const table = buildTable(
      [SECTION_WIDTH],
      ['Section'],
      labels.map((label) => [label]),
    )
    const to = (table[0]?.length ?? 0) - 1
    const hot =
      state.hover && state.hover.kind === 'open' ? state.hover.item : state.kbd ? state.index : -1
    const marks: Mark[] = []
    const hits: Hit<HitAction>[] = labels.map((label, index) => ({
      row: 3 + index,
      from: 1,
      to,
      action: { kind: 'open', item: index },
    }))
    if (hot >= 0) {
      marks.push({ row: 3 + hot, from: 1, to, cls: 'hl' })
    }

    const result: PanelResult = composeView<HitAction>([{ lines: table, marks, hits }])
    result.hint = buildHintText([['UP/DOWN - Select', 'LMB/ENTER - Open']])
    return result
  }

  function buildContent(
    ctx: AppContext,
    layout: { maxRows: number; maxWidth: number },
  ): PanelResult {
    if (state.view === null) {
      const content = sectionsView()
      state.hits = content.hits
      return content
    }
    const panel = panels[state.view]
    const panelState = state.panelStates[state.view]
    if (!panel || panelState === undefined) {
      const content = sectionsView()
      state.hits = content.hits
      return content
    }
    const content = panel.render(panelState, ctx, {
      hover: state.hover,
      kbd: state.kbd,
      maxRows: layout.maxRows,
      maxWidth: layout.maxWidth,
    })
    state.hits = content.hits
    return content
  }

  // Встроенный вид: { lines, marks, width, hint }; положение на экране сообщает setOrigin.
  function renderInline(
    ctx: AppContext,
    layout: { maxRows: number; maxWidth: number },
  ): PanelResult {
    return buildContent(ctx, layout)
  }

  function setOrigin(row: number, col: number): void {
    state.origin = { row, col }
  }

  function hitAt(cell: TerminalCell): Hit<HitAction> | null {
    const row = cell.row - state.origin.row
    const col = cell.col - state.origin.col
    for (let index = state.hits.length - 1; index >= 0; index -= 1) {
      const hit = state.hits[index]
      if (hit && hit.row === row && col >= hit.from && col < hit.to) {
        return hit
      }
    }
    return null
  }

  // Мышь: cell - клетка экрана или null (мышь вне настроек). Возвращает true над пунктом.
  function pointerMove(_ctx: AppContext, cell: TerminalCell | null): boolean {
    if (!cell) {
      state.hover = null
      return false
    }

    state.kbd = false
    const hit = hitAt(cell)
    state.hover = hit ? hit.action : null
    return Boolean(hit)
  }

  function pointerDown(ctx: AppContext, cell: TerminalCell | null): boolean {
    if (!cell) return false
    const hit = hitAt(cell)
    if (!hit) {
      return false
    }

    state.kbd = false
    state.hover = null
    if (state.view === null) {
      if (hit.action.kind === 'open') {
        enterPanel(hit.action.item, ctx)
      }
    } else {
      const panel = panels[state.view]
      const panelState = state.panelStates[state.view]
      if (panel && panelState !== undefined) {
        panel.activate(panelState, ctx, hit.action, { back, kbd: state.kbd })
      }
    }
    return true
  }

  function onWheel(ctx: AppContext, dir: number): void {
    if (state.view === null) return
    const panel = panels[state.view]
    const panelState = state.panelStates[state.view]
    if (panel?.onWheel && panelState !== undefined) panel.onWheel(panelState, ctx, dir)
  }

  // true, пока в панели вводится текст: клавиша S тогда не должна открывать настройки.
  function wantsText(): boolean {
    if (state.view === null) return false
    const panel = panels[state.view]
    const panelState = state.panelStates[state.view]
    if (!panel || panelState === undefined) return false
    return panel.wantsText(panelState)
  }

  function onKeyDown(ctx: AppContext, event: KeyboardEvent): void {
    const wasKbd = state.kbd
    if (event.key.startsWith('Arrow') || event.key === 'Enter') {
      state.kbd = true
      state.hover = null
    }

    if (state.view !== null) {
      const panel = panels[state.view]
      const panelState = state.panelStates[state.view]
      if (!panel || panelState === undefined) return
      const api: PanelApi = { back, kbd: wasKbd }
      panel.onKeyDown(panelState, ctx, event, api)
      return
    }

    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault()
      state.index = stepIndex(
        state.index,
        panels.length,
        event.key === 'ArrowDown' ? 1 : -1,
        wasKbd,
      )
    } else if (event.key === 'Enter' && wasKbd) {
      event.preventDefault()
      enterPanel(state.index, ctx)
    }
  }

  return {
    close,
    // true, если текущий вид рисуется крупно (список разделов, Reset); карточки цветов - обычным шрифтом.
    isBig: () => state.view === null || (panels[state.view]?.big ?? false),
    renderInline,
    setOrigin,
    pointerMove,
    pointerDown,
    onWheel,
    wantsText,
    onKeyDown,
  }
}
