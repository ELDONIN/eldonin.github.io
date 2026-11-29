import type { AsciiArt } from '../ascii-arts'
import { buildRows } from '../core'
import type { AppContext, Program, ProgramOutput } from '../types'

// Полноэкранный просмотр одного арта. Открывается кликом по арту на вкладке ARTS.
// Сам арт рисуется крупно (32px, если помещается), а название, номер и подсказка
// остаются обычными 16px. Страница при этом всегда 16px: крупный шрифт только у блока арта.
// Управление: Esc - выйти, стрелки - листать. Больше ничего.

// Внизу сверху вниз: название, пустая строка, подсказка; ещё строка запаса.
const FOOTER_ROWS = 4
const GAP_ROWS = 1
const SIDE_MARGIN = 2
const HINT = 'ESC - Exit    ARROWS - Previous, next'
// Единственное место с крупным шрифтом: сам арт рисуется вдвое крупнее (32px вместо 16px).
const ART_SCALE = 2

interface ArtViewState {
  arts: readonly AsciiArt[]
  index: number
}

export function createArtViewProgram(): Program<ArtViewState> {
  return {
    id: 'artview',
    // Просмотр арта занимает весь экран, без панели вкладок.
    fullscreen: true,
    label: 'Art',
    createState,
    enter,
    render,
    onKeyDown,
  }
}

function createState(): ArtViewState {
  return { arts: [], index: 0 }
}

function enter(programState: ArtViewState, ctx: AppContext, args: readonly unknown[] = []): void {
  const [arts, index] = args
  if (!Array.isArray(arts) || arts.length === 0) {
    return
  }

  programState.arts = arts as AsciiArt[]
  const requestedIndex = typeof index === 'number' ? index : 0
  programState.index = Math.min(Math.max(0, requestedIndex), arts.length - 1)
  ctx.setActiveProgram('artview')
}

function render(programState: ArtViewState, ctx: AppContext): ProgramOutput {
  const art = programState.arts[programState.index]
  if (!art) {
    return { kind: 'text', lines: [] }
  }

  const cols = ctx.viewportCols
  const rows = ctx.viewportRows

  // Арт вдвое крупнее, если помещается по ширине и высоте, иначе обычного размера.
  const availRows = Math.max(1, rows - FOOTER_ROWS - GAP_ROWS)
  const big = art.width * ART_SCALE + SIDE_MARGIN * 2 <= cols && art.height * ART_SCALE <= availRows
  const scale: 1 | 2 = big ? 2 : 1
  const artCols = art.width * scale
  const artRows = art.height * scale
  const top = Math.max(0, Math.floor((availRows - artRows) / 2))
  const left = Math.max(0, Math.floor((cols - artCols) / 2))

  return {
    kind: 'art',
    rows: buildRows(art.lines),
    scale,
    topRows: top,
    leftCols: big ? Math.floor(left / ART_SCALE) : left,
    footer: [art.caption, '', HINT],
  }
}

function onKeyDown(programState: ArtViewState, ctx: AppContext, event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    ctx.returnToMenu()
    return
  }

  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
    event.preventDefault()
    if (!event.repeat) {
      step(programState, 1)
    }
    return
  }

  if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
    event.preventDefault()
    if (!event.repeat) {
      step(programState, -1)
    }
  }
}

function step(programState: ArtViewState, direction: number): void {
  const count = programState.arts.length
  programState.index = (programState.index + direction + count) % count
}
