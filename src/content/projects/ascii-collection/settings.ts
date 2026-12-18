import { buildHintText, composeView, stepIndex } from './core'
import { buildCardGrid, cardArt } from './cards'
import { createColorPanel } from './programs/color'
import { createResetPanel } from './programs/reset'
import type {
  AnyPanel,
  AppContext,
  Hit,
  HitAction,
  PanelApi,
  PanelResult,
  SettingsApi,
  TerminalCell,
} from './types'

// Настройки: Color change и Reset data. Показываются только во вкладке SETTINGS главной
// страницы (renderInline): карточки с мини-артами, подсветка под мышью или выбранной стрелками,
// выбор мышью и клавиатурой.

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

  function sectionsView(maxWidth: number): PanelResult {
    const hot =
      state.hover && state.hover.kind === 'open' ? state.hover.item : state.kbd ? state.index : -1
    const grid = buildCardGrid(
      panels.map((panel) => ({ title: panel.label, art: cardArt(panel.id) })),
      maxWidth,
      hot,
    )
    const hits: Hit<HitAction>[] = grid.placements.flatMap((placement) => {
      const rows: Hit<HitAction>[] = []
      for (let row = placement.y; row < placement.y + placement.height; row += 1) {
        rows.push({
          row,
          from: placement.x,
          to: placement.x + placement.width,
          action: { kind: 'open', item: placement.index },
        })
      }
      return rows
    })

    const result: PanelResult = composeView<HitAction>([
      { lines: grid.lines, marks: grid.marks, hits },
    ])
    result.hint = buildHintText([['ARROWS - Select', 'LMB/ENTER - Open']])
    return result
  }

  function buildContent(
    ctx: AppContext,
    layout: { maxRows: number; maxWidth: number },
  ): PanelResult {
    if (state.view === null) {
      const content = sectionsView(layout.maxWidth)
      state.hits = content.hits
      return content
    }
    const panel = panels[state.view]
    const panelState = state.panelStates[state.view]
    if (!panel || panelState === undefined) {
      const content = sectionsView(layout.maxWidth)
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
    if (
      event.key.startsWith('Arrow') ||
      event.key === 'Enter' ||
      event.key === 'PageUp' ||
      event.key === 'PageDown' ||
      event.key === 'Home' ||
      event.key === 'End' ||
      event.key === ' '
    ) {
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

    // Home/End/PageUp/PageDown и пробел листают список разделов: браузер страницу не скроллит.
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      state.index = event.key === 'Home' ? 0 : panels.length - 1
      return
    }

    const forward =
      event.key === 'ArrowDown' ||
      event.key === 'ArrowRight' ||
      event.key === 'PageDown' ||
      (event.key === ' ' && !event.shiftKey)
    const backward =
      event.key === 'ArrowUp' ||
      event.key === 'ArrowLeft' ||
      event.key === 'PageUp' ||
      (event.key === ' ' && event.shiftKey)

    if (forward || backward) {
      event.preventDefault()
      state.index = stepIndex(state.index, panels.length, forward ? 1 : -1, wasKbd)
    } else if (event.key === 'Enter' && wasKbd) {
      event.preventDefault()
      enterPanel(state.index, ctx)
    }
  }

  return {
    close,
    renderInline,
    setOrigin,
    pointerMove,
    pointerDown,
    onWheel,
    wantsText,
    onKeyDown,
  }
}
