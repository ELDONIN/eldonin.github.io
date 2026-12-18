import { BOX_SINGLE, buildHintText, composeView } from '../core'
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
const BUTTON_LABEL_WIDTH = 3
const BUTTON_INNER_WIDTH = BUTTON_LABEL_WIDTH + 4
const BUTTON_WIDTH = BUTTON_INNER_WIDTH + 2
const BUTTON_GAP = 3
const BUTTON_ROWS = 3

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

function buttonBox(label: string): string[] {
  const text = `  ${label.padEnd(BUTTON_LABEL_WIDTH)}  `
  return [
    `${BOX_SINGLE.tl}${BOX_SINGLE.h.repeat(BUTTON_INNER_WIDTH)}${BOX_SINGLE.tr}`,
    `${BOX_SINGLE.v}${text}${BOX_SINGLE.v}`,
    `${BOX_SINGLE.bl}${BOX_SINGLE.h.repeat(BUTTON_INNER_WIDTH)}${BOX_SINGLE.br}`,
  ]
}

function renderConfirm(ps: ResetState, view: PanelView): PanelResult {
  const yesBox = buttonBox('Yes')
  const noBox = buttonBox('No')
  const gap = ' '.repeat(BUTTON_GAP)
  const buttonLines = yesBox.map((line, index) => `${line}${gap}${noBox[index] ?? ''}`)

  const marks: Mark[] = []
  const hits: Hit<HitAction>[] = []
  const buttons = [
    { index: YES, start: 0 },
    { index: NO, start: BUTTON_WIDTH + BUTTON_GAP },
  ]
  const hot = view.hover && view.hover.kind === 'confirm' ? view.hover.item : ps.button

  buttons.forEach((button) => {
    for (let row = 0; row < BUTTON_ROWS; row += 1) {
      hits.push({
        row,
        from: button.start,
        to: button.start + BUTTON_WIDTH,
        action: { kind: 'confirm', item: button.index },
      })
      if (hot === button.index) {
        marks.push({
          row,
          from: button.start,
          to: button.start + BUTTON_WIDTH,
          cls: 'hl',
        })
      }
    }
  })

  const result: PanelResult = composeView<HitAction>([
    { lines: ['Reset data?'] },
    { lines: ['Settings and saved progress will be deleted.'] },
    { lines: [''] },
    { lines: buttonLines, marks, hits },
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
  } else if (
    event.key === 'ArrowLeft' ||
    event.key === 'ArrowRight' ||
    event.key === 'Tab' ||
    event.key === 'PageUp' ||
    event.key === 'PageDown'
  ) {
    event.preventDefault()
    ps.button = 1 - ps.button
  } else if (event.key === 'Home' || event.key === 'End') {
    // Home/End тоже выбирают кнопку: клавиши не уходят в браузерный скролл страницы.
    event.preventDefault()
    ps.button = event.key === 'Home' ? YES : NO
  } else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    finish(ps, ctx, ps.button === YES, api)
  }
}
