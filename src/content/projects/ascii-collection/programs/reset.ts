import { buildHintText, buildTable, composeView, stepIndex } from '../core'
import type {
  AppContext,
  Hit,
  HitAction,
  Mark,
  Panel,
  PanelApi,
  PanelResult,
  PanelView,
} from '../types'

// Панель настроек "Reset data". scope понимает ctx.resetData(scope).
type ResetScope = 'all' | 'console' | 'schemes' | 'render3d' | 'gameoflife' | 'snake'

const SCOPES: readonly { id: ResetScope; label: string }[] = [
  { id: 'all', label: 'All data' },
  { id: 'console', label: 'Current colors' },
  { id: 'schemes', label: 'My combinations' },
  { id: 'render3d', label: 'Render 3D' },
  { id: 'gameoflife', label: 'Game of Life' },
  { id: 'snake', label: 'Snake' },
]
const TABLE_WIDTH = 22
const YES = 0
const NO = 1

interface ResetState {
  index: number
  confirming: boolean
  button: number
  message: string
}

export function createResetPanel(): Panel<ResetState> {
  return {
    id: 'reset',
    label: 'Reset data',
    big: true,
    createState,
    enter,
    render,
    onKeyDown,
    activate,
    wantsText: () => false,
  }
}

function createState(): ResetState {
  return { index: 0, confirming: false, button: NO, message: '' }
}

function enter(ps: ResetState): void {
  ps.confirming = false
  ps.message = ''
}

function render(ps: ResetState, ctx: AppContext, view: PanelView): PanelResult {
  const message: { lines: string[] } = { lines: [ps.message || ' '] }
  if (ps.confirming) {
    return renderConfirm(ps, view, message)
  }

  const table = buildTable(
    [TABLE_WIDTH],
    ['Data to reset'],
    SCOPES.map((scope) => [scope.label]),
  )
  const hot = view.hover && view.hover.kind === 'scope' ? view.hover.item : view.kbd ? ps.index : -1
  const to = (table[0]?.length ?? 0) - 1
  const marks: Mark[] = []
  const hits: Hit<HitAction>[] = SCOPES.map((scope, index) => ({
    row: 3 + index,
    from: 1,
    to,
    action: { kind: 'scope', item: index },
  }))
  if (hot >= 0) {
    marks.push({ row: 3 + hot, from: 1, to, cls: 'hl' })
  }

  const result: PanelResult = composeView<HitAction>([
    { lines: table, marks, hits },
    { lines: [''] },
    message,
  ])
  result.hint = buildHintText([['UP/DOWN - Select', 'LMB/ENTER - Reset', 'ESC - Back']])
  return result
}

function renderConfirm(ps: ResetState, view: PanelView, message: { lines: string[] }): PanelResult {
  const labels = ['[ Yes ]', '[ No ]']
  const line = labels.join('   ')
  const marks: Mark[] = []
  const hits: Hit<HitAction>[] = []
  let from = 0
  labels.forEach((label, index) => {
    hits.push({
      row: 0,
      from,
      to: from + label.length,
      action: { kind: 'confirm', item: index },
    })
    const hot = view.hover && view.hover.kind === 'confirm' ? view.hover.item : ps.button
    if (hot === index) {
      marks.push({ row: 0, from, to: from + label.length, cls: 'hl' })
    }
    from += label.length + 3
  })

  const scope = SCOPES[ps.index]
  const result: PanelResult = composeView<HitAction>([
    { lines: [`Reset "${scope?.label ?? ''}"?`] },
    { lines: [''] },
    { lines: [line], marks, hits },
    { lines: [''] },
    message,
  ])
  result.hint = buildHintText([['Y - Yes', 'N - No', 'ESC - Cancel']])
  return result
}

function onKeyDown(ps: ResetState, ctx: AppContext, event: KeyboardEvent, api: PanelApi): void {
  if (ps.confirming) {
    handleConfirmKey(ps, ctx, event)
    return
  }

  ps.message = ''
  if (event.key === 'Escape') {
    event.preventDefault()
    api.back()
  } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    event.preventDefault()
    ps.index = stepIndex(ps.index, SCOPES.length, event.key === 'ArrowDown' ? 1 : -1, api.kbd)
  } else if (event.key === 'Enter' && api.kbd) {
    event.preventDefault()
    ask(ps)
  }
}

function ask(ps: ResetState): void {
  ps.confirming = true
  ps.button = NO
}

function activate(ps: ResetState, ctx: AppContext, action: HitAction): void {
  if (ps.confirming) {
    if (action.kind === 'confirm') {
      finish(ps, ctx, action.item === YES)
    }
    return
  }

  if (action.kind === 'scope') {
    ps.index = action.item
    ask(ps)
  }
}

function finish(ps: ResetState, ctx: AppContext, yes: boolean): void {
  ps.confirming = false
  if (yes) {
    const scope = SCOPES[ps.index]
    if (!scope) return
    ctx.resetData(scope.id)
    ps.message = `Done: ${scope.label} reset`
  } else {
    ps.message = ''
  }
}

// Y/N по event.code работают и в русской раскладке.
function handleConfirmKey(ps: ResetState, ctx: AppContext, event: KeyboardEvent): void {
  if (event.ctrlKey || event.metaKey || event.altKey) {
    return
  }

  const key = event.key.toLowerCase()
  if (event.code === 'KeyY' || key === 'y' || key === 'н') {
    event.preventDefault()
    finish(ps, ctx, true)
  } else if (event.code === 'KeyN' || key === 'n' || key === 'т' || event.key === 'Escape') {
    event.preventDefault()
    finish(ps, ctx, false)
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'Tab') {
    event.preventDefault()
    ps.button = 1 - ps.button
  } else if (event.key === 'Enter') {
    event.preventDefault()
    finish(ps, ctx, ps.button === YES)
  }
}
