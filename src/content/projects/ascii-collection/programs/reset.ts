import { buildHintText, composeView } from '../core'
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

// Панель "Reset data": сразу показывает подтверждение удаления всех данных.
const YES = 0
const NO = 1

interface ResetState {
  button: number
}

export function createResetPanel(): Panel<ResetState> {
  return {
    id: 'reset',
    label: 'Reset data',
    createState,
    enter,
    render,
    onKeyDown,
    activate,
    wantsText: () => false,
  }
}

function createState(): ResetState {
  return { button: NO }
}

function enter(ps: ResetState): void {
  ps.button = NO
}

function render(ps: ResetState, _ctx: AppContext, view: PanelView): PanelResult {
  return renderConfirm(ps, view)
}

function renderConfirm(ps: ResetState, view: PanelView): PanelResult {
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

  const result: PanelResult = composeView<HitAction>([
    { lines: ['Reset all data?'] },
    { lines: [''] },
    { lines: [line], marks, hits },
    { lines: [''] },
    { lines: ['Settings and saved progress will be deleted.'] },
  ])
  result.hint = buildHintText([['Y - Yes', 'N - No', 'ESC - Cancel']])
  return result
}

function onKeyDown(ps: ResetState, ctx: AppContext, event: KeyboardEvent, api: PanelApi): void {
  handleConfirmKey(ps, ctx, event, api)
}

function activate(ps: ResetState, ctx: AppContext, action: HitAction, api?: PanelApi): void {
  if (action.kind === 'confirm') {
    finish(ps, ctx, action.item === YES, api)
  }
}

function finish(ps: ResetState, ctx: AppContext, yes: boolean, api?: PanelApi): void {
  ps.button = NO
  if (yes) {
    ctx.resetData('all')
  }
  api?.back()
}

// Y/N по event.code работают и в русской раскладке.
function handleConfirmKey(
  ps: ResetState,
  ctx: AppContext,
  event: KeyboardEvent,
  api: PanelApi,
): void {
  if (event.ctrlKey || event.metaKey || event.altKey) {
    return
  }

  const key = event.key.toLowerCase()
  if (event.code === 'KeyY' || key === 'y' || key === 'н') {
    event.preventDefault()
    finish(ps, ctx, true, api)
  } else if (event.code === 'KeyN' || key === 'n' || key === 'т' || event.key === 'Escape') {
    event.preventDefault()
    finish(ps, ctx, false, api)
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'Tab') {
    event.preventDefault()
    ps.button = 1 - ps.button
  } else if (event.key === 'Enter') {
    event.preventDefault()
    finish(ps, ctx, ps.button === YES, api)
  }
}
