// Главная страница: слева панель вкладок (ARTS, GAMES, SETTINGS, LINKS), справа от
// двойного разделителя - содержимое выбранной вкладки.
//
// Вкладки переключаются только мышью. Содержимое вкладки управляется и мышью, и клавиатурой
// (стрелки, Enter). Содержимое выровнено по центру области, подсказка стоит у нижнего края.
// Игры, список Settings и панель Reset data - карточки 16px с мини-артами (cards.ts).
// Игры открываются в правой области, пока панель вкладок остаётся на экране
// (renderSidebar, hitChrome).

import {
  BANNERS,
  BOX_DOUBLE,
  BOX_SINGLE,
  ITEM_HEIGHT,
  bannerItem,
  buildHintText,
  buildRows,
  buildTable,
  getTerminalCell,
  textLength,
  titleBox,
} from './core'
import { ASCII_ARTS } from './ascii-arts'
import type { AsciiArt } from './ascii-arts'
import { ASCII_LINKS } from './ascii-links'
import { barStyle, buildCardGrid, cardArt } from './cards'
import type { CardPlacement } from './cards'
import { isTapGesture } from '@/shared/lib/host/tap'
import { scrollRowsForDrag } from './lib/gestures'
import {
  FLING_TAU,
  SCROLL_TAU,
  approachScroll,
  clampScroll,
  flingTarget,
  sampleVelocity,
  wheelScrollRows,
} from './lib/scroll'
import type {
  AppContext,
  GridScreen,
  Mark,
  PointerEventLike,
  Program,
  Row,
  SettingsApi,
  TerminalCell,
} from './types'

type Canvas = string[][]

interface Area {
  x: number
  y: number
  width: number
  height: number
  footerY: number
}

interface ArtBox {
  index: number
  x: number
  y: number
  w: number
  h: number
}

interface ArtLayout {
  key: string
  boxes: ArtBox[]
  total: number
}

interface ArtViewState {
  /** Текущая позиция списка в строках (дробная), по ней идёт отрисовка. */
  scroll: number
  /** Цель плавной прокрутки; колесо, клавиши и свайп двигают её. */
  target: number
  /** Постоянная времени сглаживания: у свайпа длиннее, чем у колеса. */
  tau: number
  active: number
  layout: ArtLayout | null
  viewHeight: number
}

interface ArtDrag {
  pointerId: number
  startX: number
  startY: number
  startScroll: number
  startCell: TerminalCell
  time: number
  lastScroll: number
  lastTime: number
  velocity: number
}

interface ListState {
  index: number
  hover: number
  kbd: boolean
}

interface LauncherHits {
  arts?: { area: Area; boxes: ArtBox[]; scroll: number }
  games?: { x: number; y: number; placements: readonly CardPlacement[] }
  links?: { x: number; y: number; width: number; count: number }
}

export interface TabRect {
  index: number
  row: number
  col: number
  width: number
  height: number
}

export interface LauncherLayout {
  compact: boolean
  cols: number
  rows: number
  sidebarWidth: number
  dividerCol: number
  separatorRow: number
  contentX: number
  contentTop: number
  contentWidth: number
  footerY: number
  footerRows: number
  tabs: readonly TabRect[]
  titleLines: readonly string[]
  titleX: number
  titleRow: number
  contentOffsetCols: number
  contentOffsetRows: number
}

interface LauncherState {
  tab: number | null
  tabHover: number
  arts: ArtViewState
  games: ListState
  links: ListState
  hits: LauncherHits | null
  layout: LauncherLayout | null
  tabs: readonly TabRect[]
  drag: ArtDrag | null
  hint: string[]
  ctx: AppContext | null
  settings: SettingsApi | null
}

type LauncherHit =
  | { kind: 'tab'; index: number }
  | { kind: 'art'; index: number }
  | { kind: 'game'; index: number }
  | { kind: 'link'; index: number }

export type ChromeHit = { kind: 'tab'; index: number }

export interface LauncherApi {
  render(ctx: AppContext, settings: SettingsApi): GridScreen
  /** Кадр анимации скролла; true — экран изменился и его нужно перерисовать. */
  tick(ctx: AppContext, deltaSeconds: number): boolean
  onKeyDown(ctx: AppContext, event: KeyboardEvent, settings: SettingsApi): void
  onPointerMove(ctx: AppContext, event: PointerEventLike): void
  onPointerDown(ctx: AppContext, event: PointerEventLike, settings: SettingsApi): void
  onPointerUp(ctx: AppContext, event: PointerEventLike): void
  onWheel(ctx: AppContext, event: PointerEventLike): void
  renderSidebar(ctx: AppContext): Row[]
  renderCompactChrome(ctx: AppContext): Row[]
  hitChrome(ctx: AppContext, event: PointerEventLike): ChromeHit | null
  onChromePointerMove(
    ctx: AppContext,
    event: PointerEventLike,
  ): { hit: ChromeHit | null; changed: boolean }
  openTab(ctx: AppContext, index: number): void
  serialize(): { tab: number | null }
  restore(saved: unknown): void
  reset(): void
}

const TABS: readonly { id: 'arts' | 'games' | 'settings' | 'links'; label: string }[] = [
  { id: 'arts', label: 'Arts' },
  { id: 'games', label: 'Games' },
  { id: 'settings', label: 'Settings' },
  { id: 'links', label: 'Links' },
]
const TAB_ARTS = 0
const TAB_GAMES = 1
const TAB_SETTINGS = 2
const TAB_LINKS = 3
// Порядок игр на вкладке GAMES.
const GAME_IDS: readonly string[] = ['render3d', 'gameoflife', 'snake']

// Название сайта крупными буквами: ASCII и Collection.
const TITLE_LINES = [...BANNERS.ascii, ...BANNERS.collection]
const TITLE_WIDTH = Math.max(...TITLE_LINES.map((line) => line.length))
// Справа от названия два пустых символа до разделителя, снизу пустая строка до линии.
const SIDEBAR_WIDTH = TITLE_WIDTH + 5
const DIVIDER_COL = SIDEBAR_WIDTH
const CONTENT_X = SIDEBAR_WIDTH + 2
// Пункты меню выравниваются по центру по высоте под заголовком.
const CONTENT_TOP = 1
// Над названием две пустые строки.
const TITLE_ROW = 2
// Заголовок выровнен по тексту пунктов (рамка пункта начинается в колонке 1).
const TITLE_X = 3
const SEPARATOR_ROW = TITLE_ROW + TITLE_LINES.length + 1
const ITEMS_TOP = SEPARATOR_ROW + 1
// Подсказка занимает одну строку у нижнего края, под ней пустая строка.
const FOOTER_ROWS = 2

// Компактный режим: верхняя полоса вместо левой панели.
const COMPACT_MAX_COLS = 120
const COMPACT_MAX_ROWS = 34
const COMPACT_TITLE = 'ASCII COLLECTION'
const COMPACT_TITLE_ROW = 1
const COMPACT_TITLE_BOX_ROWS = 3
const COMPACT_TABS_TOP = COMPACT_TITLE_ROW + COMPACT_TITLE_BOX_ROWS
const COMPACT_TAB_HEIGHT = 3
const COMPACT_FOOTER_ROWS = 2
const COMPACT_TAB_MIN_WIDTH = 6
const COMPACT_TAB_GAP = 1
const COMPACT_TAB_GAP_MAX = 6

export function resolveLauncherLayout(cols: number, rows: number): LauncherLayout {
  const safeCols = Math.max(1, Math.floor(cols))
  const safeRows = Math.max(1, Math.floor(rows))
  const compact = safeCols < COMPACT_MAX_COLS || safeRows < COMPACT_MAX_ROWS

  if (!compact) {
    const itemsTop = Math.max(ITEMS_TOP, Math.floor((safeRows - TABS.length * ITEM_HEIGHT) / 2))
    const footerY = safeRows - FOOTER_ROWS
    return {
      compact: false,
      cols: safeCols,
      rows: safeRows,
      sidebarWidth: SIDEBAR_WIDTH,
      dividerCol: DIVIDER_COL,
      separatorRow: SEPARATOR_ROW,
      contentX: CONTENT_X,
      contentTop: CONTENT_TOP,
      contentWidth: Math.max(10, safeCols - CONTENT_X - 2),
      footerY,
      footerRows: FOOTER_ROWS,
      tabs: TABS.map((_tab, index) => ({
        index,
        row: itemsTop + index * ITEM_HEIGHT,
        col: 0,
        width: SIDEBAR_WIDTH,
        height: ITEM_HEIGHT,
      })),
      titleLines: TITLE_LINES,
      titleX: TITLE_X,
      titleRow: TITLE_ROW,
      contentOffsetCols: CONTENT_X,
      contentOffsetRows: 0,
    }
  }

  const footerRows = COMPACT_FOOTER_ROWS
  const footerY = Math.max(0, safeRows - footerRows)
  // Внутри двойной рамки по одному пробелу слева и справа от названия.
  const titleLimit = Math.max(1, Math.min(COMPACT_TITLE.length, safeCols - 4))
  const title = COMPACT_TITLE.slice(0, titleLimit)
  const titleBoxWidth = textLength(title) + 4
  const tabsTop = COMPACT_TABS_TOP
  const contentTop = Math.min(tabsTop + COMPACT_TAB_HEIGHT, Math.max(0, footerY - 1))
  return {
    compact: true,
    cols: safeCols,
    rows: safeRows,
    sidebarWidth: 0,
    dividerCol: -1,
    separatorRow: -1,
    contentX: 1,
    contentTop,
    contentWidth: Math.max(1, safeCols - 2),
    footerY,
    footerRows,
    tabs: buildCompactTabs(safeCols, tabsTop),
    titleLines: [title],
    titleX: Math.max(0, Math.floor((safeCols - titleBoxWidth) / 2)),
    titleRow: COMPACT_TITLE_ROW,
    contentOffsetCols: 0,
    contentOffsetRows: contentTop,
  }
}

function compactTabLabels(cols: number): readonly string[] {
  if (cols >= 64) {
    return ['ARTS', 'GAMES', 'SETTINGS', 'LINKS']
  }
  if (cols >= 40) {
    return ['ARTS', 'GAMES', 'SET', 'LINKS']
  }
  return ['A', 'G', 'S', 'L']
}

function buildCompactTabs(cols: number, top: number): TabRect[] {
  const labels = compactTabLabels(cols)
  const gapCount = Math.max(1, labels.length - 1)
  const regionLeft = Math.min(1, Math.max(0, cols - 1))
  const regionWidth = Math.max(1, cols - regionLeft)
  const available = Math.max(labels.length, regionWidth - COMPACT_TAB_GAP * gapCount)
  const maxWidth = Math.max(3, Math.floor(available / labels.length))
  const widths = labels.map((label) =>
    Math.max(3, Math.min(Math.max(COMPACT_TAB_MIN_WIDTH, textLength(label) + 2), maxWidth)),
  )
  const contentWidth = widths.reduce((sum, width) => sum + width, 0)
  const free = Math.max(0, regionWidth - contentWidth)
  const gap = Math.max(
    COMPACT_TAB_GAP,
    Math.min(COMPACT_TAB_GAP_MAX, Math.floor((free - 1) / gapCount)),
  )
  const total = contentWidth + gap * gapCount
  // Группа вкладок центрируется в своей области: в игре эта область начинается справа от MENU.
  let x = regionLeft + Math.max(0, Math.floor((regionWidth - total) / 2))
  return widths.map((width, index) => {
    const rect: TabRect = { index, row: top, col: x, width, height: COMPACT_TAB_HEIGHT }
    x += width + gap
    return rect
  })
}

export interface LauncherOptions {
  /** Пользователь просит уменьшить движение: скролл без анимации и инерции. */
  prefersReducedMotion?: () => boolean
}

export function createLauncher(options: LauncherOptions = {}): LauncherApi {
  const reducedMotion = (): boolean => options.prefersReducedMotion?.() ?? false
  const state: LauncherState = {
    tab: TAB_ARTS, // при первом входе сразу открыта вкладка ARTS
    tabHover: -1,
    arts: { scroll: 0, target: 0, tau: SCROLL_TAU, active: -1, layout: null, viewHeight: 0 },
    // hover - пункт под мышью, kbd - выбор стрелками (подсвечивается, пока мышь не сдвинули)
    games: { index: 0, hover: -1, kbd: false },
    links: { index: 0, hover: -1, kbd: false },
    hits: null,
    layout: null,
    tabs: [],
    drag: null,
    hint: [],
    ctx: null,
    settings: null,
  }

  // ---------- arts scroll ----------
  function maxScrollOf(): number {
    const layout = state.arts.layout
    return layout ? Math.max(0, layout.total - state.arts.viewHeight) : 0
  }

  // Держит текущую и целевую позиции списка в допустимых границах.
  function clampArtScroll(): void {
    const max = maxScrollOf()
    state.arts.scroll = clampScroll(state.arts.scroll, max)
    state.arts.target = clampScroll(state.arts.target, max)
  }

  // Плавная прокрутка к цели; при reduced motion — сразу, без анимации.
  function setScrollTarget(target: number, tau = SCROLL_TAU): void {
    const view = state.arts
    view.target = clampScroll(target, maxScrollOf())
    view.tau = tau
    if (reducedMotion()) {
      view.scroll = view.target
    }
  }

  function stopAnimation(): void {
    state.arts.target = state.arts.scroll
    state.arts.tau = SCROLL_TAU
  }

  // ---------- persistence ----------
  function serialize() {
    return { tab: state.tab }
  }

  function restore(saved: unknown): void {
    const record = typeof saved === 'object' && saved !== null ? (saved as { tab?: unknown }) : null
    const raw = record?.tab
    const tab = typeof raw === 'number' ? Math.floor(raw) : TAB_ARTS
    state.tab = tab >= 0 && tab < TABS.length ? tab : TAB_ARTS
    state.drag = null
    state.tabHover = -1
    stopAnimation()
  }

  function reset(): void {
    restore(null)
    state.arts.scroll = 0
    state.arts.target = 0
    state.arts.tau = SCROLL_TAU
    state.arts.active = -1
  }

  function selectTab(ctx: AppContext, index: number): void {
    state.tab = index
    state.drag = null
    state.tabHover = -1
    stopAnimation()
    state.games.hover = -1
    state.games.kbd = false
    state.links.hover = -1
    state.links.kbd = false
    state.arts.active = -1
    if (state.settings) {
      state.settings.close()
    }
    ctx.persistUiState()
  }

  // ---------- render ----------
  function fullSize(ctx: AppContext): { cols: number; rows: number } {
    return {
      cols: Math.max(1, ctx.viewportCols + ctx.contentOffsetCols),
      rows: Math.max(1, ctx.viewportRows + ctx.contentOffsetRows),
    }
  }

  function applyLayout(layout: LauncherLayout): void {
    state.layout = layout
    state.tabs = layout.tabs
  }

  function render(ctx: AppContext, settings: SettingsApi): GridScreen {
    state.ctx = ctx
    state.settings = settings
    const size = fullSize(ctx)
    const layout = resolveLauncherLayout(size.cols, size.rows)
    applyLayout(layout)
    const cols = layout.cols
    const rows = layout.rows
    const canvas = createCanvas(cols, rows)
    const marks: Mark[] = []
    const area: Area = {
      x: layout.contentX,
      y: layout.contentTop,
      width: layout.contentWidth,
      footerY: layout.footerY,
      height: Math.max(3, layout.footerY - 1 - layout.contentTop),
    }

    state.hits = {}
    state.hint = []

    if (layout.compact) {
      drawCompactHeader(canvas, layout, marks)
    } else {
      drawSidebar(canvas, layout)
      drawDivider(canvas, layout)
    }

    switch (state.tab) {
      case TAB_ARTS:
        drawArts(canvas, marks, area)
        break
      case TAB_GAMES:
        drawGames(canvas, marks, area, ctx)
        break
      case TAB_SETTINGS:
        drawSettings(canvas, marks, area, ctx, settings)
        break
      case TAB_LINKS:
        drawLinks(canvas, marks, area)
        break
      default:
        drawCentered(canvas, area, ['Click on the menu item'], true)
    }

    state.hint.forEach((line, row) => {
      drawText(canvas, centerX(area, line.length), area.footerY + row, line, area.width)
    })

    return {
      kind: 'grid',
      rows: buildRows(
        canvas.map((row) => row.join('')),
        marks,
      ),
      touchAction: state.tab === TAB_ARTS ? 'none' : undefined,
    }
  }

  // Панель вкладок отдельно: рисуется слева от запущенной игры.
  function renderSidebar(ctx: AppContext): Row[] {
    state.ctx = ctx
    const size = fullSize(ctx)
    const layout = resolveLauncherLayout(size.cols, size.rows)
    applyLayout(layout)
    const canvas = createCanvas(Math.max(1, layout.contentOffsetCols), size.rows)
    drawSidebar(canvas, layout)
    drawDivider(canvas, layout)
    return buildRows(canvas.map((row) => row.join('')))
  }

  // Верхняя полоса в компактном режиме: заголовок и вкладки.
  function renderCompactChrome(ctx: AppContext): Row[] {
    state.ctx = ctx
    const size = fullSize(ctx)
    const layout = resolveLauncherLayout(size.cols, size.rows)
    applyLayout(layout)
    const canvas = createCanvas(layout.cols, Math.max(1, layout.contentOffsetRows))
    const marks: Mark[] = []
    drawCompactHeader(canvas, layout, marks)
    return buildRows(
      canvas.map((row) => row.join('')),
      marks,
    )
  }

  function chromeHitAt(cell: TerminalCell | null): ChromeHit | null {
    if (!cell) {
      return null
    }
    const tab = state.tabs.find((rect) => containsCell(rect, cell))
    return tab ? { kind: 'tab', index: tab.index } : null
  }

  function hitChrome(ctx: AppContext, event: PointerEventLike): ChromeHit | null {
    const cell = getTerminalCell(ctx, event.clientX, event.clientY, true)
    return chromeHitAt(cell)
  }

  // Наведение на верхнюю полосу запущенной программы: обновляет подсветку и сообщает,
  // что экран нужно перерисовать.
  function onChromePointerMove(
    ctx: AppContext,
    event: PointerEventLike,
  ): { hit: ChromeHit | null; changed: boolean } {
    state.ctx = ctx
    const cell = getTerminalCell(ctx, event.clientX, event.clientY, true)
    const hit = chromeHitAt(cell)
    const tabHover = hit?.kind === 'tab' ? hit.index : -1
    const changed = tabHover !== state.tabHover
    state.tabHover = tabHover
    return { hit, changed }
  }

  function openTab(ctx: AppContext, index: number): void {
    selectTab(ctx, index)
  }

  function drawSidebar(canvas: Canvas, layout: LauncherLayout): void {
    layout.titleLines.forEach((line, row) => {
      drawText(canvas, layout.titleX, layout.titleRow + row, line)
    })
    drawText(canvas, 0, layout.separatorRow, BOX_DOUBLE.h.repeat(layout.sidebarWidth))

    layout.tabs.forEach((tab, index) => {
      const entry = TABS[index]
      if (!entry) return
      const item = bannerItem(BANNERS[entry.id], index === state.tab, layout.sidebarWidth - 2)
      item.forEach((line, row) => {
        drawText(canvas, 1, tab.row + row, line)
      })
    })
  }

  function drawCompactHeader(canvas: Canvas, layout: LauncherLayout, marks: Mark[]): void {
    const title = layout.titleLines[0] ?? ''
    titleBox(title, textLength(title) + 2).forEach((line, row) => {
      drawText(canvas, layout.titleX, layout.titleRow + row, line, layout.cols - layout.titleX)
    })

    const labels = compactTabLabels(layout.cols)
    const labelRow = (layout.tabs[0]?.row ?? 1) + 1
    const canvasCols = canvas[0]?.length ?? layout.cols
    layout.tabs.forEach((tab, index) => {
      const label = labels[index] ?? ''
      const labelWidth = textLength(label)
      const x = tab.col + Math.max(0, Math.floor((tab.width - labelWidth) / 2))
      drawText(canvas, x, labelRow, label, tab.col + tab.width - x)
      const selected = index === state.tab
      const hovered = index === state.tabHover
      if (selected) {
        // Выбранный пункт: инвертированный текст в прямоугольной плашке без боковых вырезов.
        const from = Math.max(0, x - 1)
        const to = Math.min(canvasCols, x + labelWidth + 1)
        if (to > from) {
          drawText(canvas, from, labelRow - 1, '▄'.repeat(to - from))
          drawText(canvas, from, labelRow + 1, '▀'.repeat(to - from))
        }
        if (x - 1 >= 0) {
          drawText(canvas, x - 1, labelRow, '█')
        }
        if (x + labelWidth < canvasCols) {
          drawText(canvas, x + labelWidth, labelRow, '█')
        }
      }
      if (selected || hovered) {
        marks.push({ row: labelRow, from: x, to: x + labelWidth, cls: 'hl' })
      }
    })

    if (layout.separatorRow >= 0) {
      drawText(canvas, 0, layout.separatorRow, BOX_DOUBLE.h.repeat(layout.cols), layout.cols)
    }
  }

  function drawDivider(canvas: Canvas, layout: LauncherLayout): void {
    if (layout.dividerCol < 0) {
      return
    }
    for (let row = 0; row < canvas.length; row += 1) {
      drawText(
        canvas,
        layout.dividerCol,
        row,
        row === layout.separatorRow ? BOX_DOUBLE.rt : BOX_DOUBLE.v,
      )
    }
  }

  // ----- ARTS -----
  function drawArts(canvas: Canvas, marks: Mark[], area: Area): void {
    const arts = ASCII_ARTS
    if (!arts.length) {
      drawCentered(canvas, area, ['No arts yet.'])
      return
    }

    const layout = getArtLayout(arts, area.width)
    const view = state.arts
    view.viewHeight = area.height
    clampArtScroll()
    // Сетка терминала построчная: дробную позицию округляем, хит-зоны считаем по ней же.
    const offset = Math.round(view.scroll)

    layout.boxes.forEach((box) => {
      const top = area.y + box.y - offset
      if (top + box.h <= area.y || top >= area.y + area.height) {
        return
      }

      const art = arts[box.index]
      if (!art) return
      const hot = box.index === view.active
      buildArtBox(art, box.w, hot).forEach((line, row) => {
        const y = top + row
        if (y < area.y || y >= area.y + area.height) {
          return
        }
        drawText(canvas, area.x + box.x, y, line, area.width - box.x)
        // Наведённый арт: плашка названия закрашена, верхняя и нижняя линии плашки - половинки
        // клеток. Всё рисуется фоном, а не символами шрифта, поэтому края ровные.
        if (hot && art.caption && row <= 2) {
          const left = area.x + box.x
          const to = Math.min(area.x + area.width, left + box.w)
          const cells = canvas[y]
          if (!cells) return
          if (row !== 1) {
            for (let x = left; x < to; x += 1) {
              cells[x] = ' '
            }
          } else {
            cells[left] = ' '
            cells[to - 1] = ' '
          }
          marks.push({ row: y, from: left, to, style: barStyle(row) })
        }
      })
    })

    drawScrollbar(canvas, area, layout.total, view.scroll)
    drawFooter(
      canvas,
      area,
      state.layout?.compact
        ? [['TAP - Open', 'SWIPE - Scroll']]
        : [['LMB - Open art', 'WHEEL - Scroll', 'ARROWS - Select', 'ENTER - Open']],
    )
    if (state.hits) state.hits.arts = { area, boxes: layout.boxes, scroll: offset }
  }

  // Арты раскладываются как стикеры: каждый занимает самое верхнее и левое свободное
  // место, где помещается, поэтому маленькие арты заполняют пустоты рядом с большими.
  function getArtLayout(arts: readonly AsciiArt[], width: number): ArtLayout {
    const key = `${String(arts.length)}:${String(width)}`
    const cached = state.arts.layout
    if (cached && cached.key === key) {
      return cached
    }

    const occupied: boolean[][] = [] // occupied[y][x] - клетка занята (с зазором в один символ)
    const isFree = (x: number, y: number, w: number, h: number): boolean => {
      for (let row = y; row < y + h; row += 1) {
        const line = occupied[row]
        if (line) {
          for (let col = x; col < x + w; col += 1) {
            if (line[col]) {
              return false
            }
          }
        }
      }
      return true
    }
    const occupy = (x: number, y: number, w: number, h: number): void => {
      for (let row = y; row < y + h + 1; row += 1) {
        const line = occupied[row] ?? []
        occupied[row] = line
        for (let col = x; col < x + w + 1; col += 1) {
          line[col] = true
        }
      }
    }

    const boxes: ArtBox[] = []
    let total = 0
    arts.forEach((art, index) => {
      const w = Math.max(art.width, textLength(art.caption)) + 4
      const h = art.height + 2 + (art.caption ? 2 : 0)
      const limit = Math.max(width, w)
      let spot: { x: number; y: number } | null = null
      for (let y = 0; spot === null; y += 1) {
        for (let x = 0; x + w <= limit; x += 1) {
          if (isFree(x, y, w, h)) {
            spot = { x, y }
            break
          }
        }
      }
      occupy(spot.x, spot.y, w, h)
      boxes.push({ index, x: spot.x, y: spot.y, w, h })
      total = Math.max(total, spot.y + h)
    })

    // Вся россыпь выравнивается по центру области.
    const right = Math.max(0, ...boxes.map((box) => box.x + box.w))
    const shift = Math.max(0, Math.floor((width - right) / 2))
    boxes.forEach((box) => {
      box.x += shift
    })

    state.arts.layout = { key, boxes, total }
    return state.arts.layout
  }

  // Арт в одинарной таблице, название (если есть) сверху отдельной строкой.
  // Наведённый арт: верхняя линия над названием из ▄, линия под названием из ▀.
  function buildArtBox(art: AsciiArt, width: number, hot: boolean): string[] {
    const b = BOX_SINGLE
    const row = (text: string): string => `${b.v} ${padText(text, width - 4)} ${b.v}`
    // Наведённая строка названия: по бокам заполненные ▐ и ▌ вместо вертикальных линий.
    const captionRow = (text: string): string =>
      hot ? `▐ ${padText(text, width - 4)} ▌` : row(text)
    const rule = (left: string, fill: string, right: string): string =>
      `${left}${fill.repeat(width - 2)}${right}`
    const lines = [rule(b.tl, hot ? '▄' : b.h, b.tr)]
    if (art.caption) {
      lines.push(captionRow(art.caption))
      lines.push(rule(b.lt, hot ? '▀' : b.h, b.rt))
    }
    art.lines.forEach((line) => lines.push(row(line)))
    lines.push(rule(b.bl, b.h, b.br))
    return lines
  }

  function drawScrollbar(canvas: Canvas, area: Area, total: number, scroll: number): void {
    if (total <= area.height) {
      return
    }

    const x = (canvas[0]?.length ?? 1) - 1
    const thumb = Math.max(1, Math.round((area.height * area.height) / total))
    const travel = area.height - thumb
    const start = Math.round((scroll / (total - area.height)) * travel)
    for (let row = 0; row < area.height; row += 1) {
      drawText(canvas, x, area.y + row, row >= start && row < start + thumb ? '█' : '░')
    }
  }

  // ----- GAMES -----
  function drawGames(canvas: Canvas, marks: Mark[], area: Area, ctx: AppContext): void {
    const programs = gamePrograms(ctx)
    const cards = programs.map((program) => ({
      title: program.label ?? program.id,
      art: cardArt(program.id),
    }))
    const highlighted =
      state.games.hover >= 0 ? state.games.hover : state.games.kbd ? state.games.index : -1
    const grid = buildCardGrid(cards, area.width, highlighted)
    const x = centerX(area, grid.width)
    const y = centerY(area, grid.height)
    grid.lines.forEach((line, row) => {
      drawText(canvas, x, y + row, line, area.width)
    })
    grid.marks.forEach((mark) => {
      marks.push({ ...mark, row: mark.row + y, from: mark.from + x, to: mark.to + x })
    })

    drawFooter(
      canvas,
      area,
      state.layout?.compact
        ? [['TAP - Open', 'ENTER - Open']]
        : [['ARROWS - Select', 'LMB/ENTER - Open']],
    )
    if (state.hits) {
      state.hits.games = { x, y, placements: grid.placements }
    }
  }

  function gamePrograms(ctx: AppContext): Program[] {
    return GAME_IDS.map((id) => ctx.programs.find((program) => program.id === id)).filter(
      (program): program is Program => program !== undefined,
    )
  }

  // ----- SETTINGS -----
  function drawSettings(
    canvas: Canvas,
    marks: Mark[],
    area: Area,
    ctx: AppContext,
    settings: SettingsApi,
  ): void {
    const view = settings.renderInline(ctx, {
      maxRows: area.height,
      maxWidth: area.width,
    })
    const x = centerX(area, view.width)
    const y = centerY(area, view.lines.length)
    settings.setOrigin(y, x)
    view.lines.forEach((line, row) => {
      drawText(canvas, x, y + row, line, area.width)
    })
    view.marks.forEach((mark) => {
      marks.push({ ...mark, row: mark.row + y, from: mark.from + x, to: mark.to + x })
    })
    drawHint(canvas, area, view.hint)
  }

  // ----- LINKS -----
  function drawLinks(canvas: Canvas, marks: Mark[], area: Area): void {
    const links = ASCII_LINKS
    if (!links.length) {
      drawCentered(canvas, area, ['No links yet.'])
      return
    }

    const nameWidth = Math.min(24, Math.max(11, ...links.map((link) => textLength(link.name))))
    const urlWidth = Math.max(
      8,
      Math.min(Math.max(...links.map((link) => textLength(link.url))), area.width - nameWidth - 7),
    )
    const table = buildTable(
      [nameWidth, urlWidth],
      ['Description', 'Link'],
      links.map((link) => [link.name, link.url]),
    )
    const tableWidth = table[0]?.length ?? 0
    const x = centerX(area, tableWidth)
    const y = centerY(area, table.length)
    table.forEach((line, row) => {
      drawText(canvas, x, y + row, line, area.width)
    })

    const highlighted =
      state.links.hover >= 0 ? state.links.hover : state.links.kbd ? state.links.index : -1
    if (highlighted >= 0) {
      addMark(marks, y + 3 + highlighted, x + 1, x + tableWidth - 1, 'hl')
    }

    drawFooter(
      canvas,
      area,
      state.layout?.compact
        ? [['TAP - Open', 'ENTER - Open']]
        : [['ARROWS - Select', 'LMB/ENTER - Open']],
    )
    if (state.hits) {
      state.hits.links = { x, y: y + 3, count: links.length, width: tableWidth }
    }
  }

  // Блок строк по центру области по горизонтали (и по вертикали при middle).
  function drawCentered(
    canvas: Canvas,
    area: Area,
    lines: readonly string[],
    middle = false,
    vertical = false,
  ): void {
    const width = Math.max(...lines.map((line) => textLength(line)))
    const x = centerX(area, width)
    const y = middle || vertical ? centerY(area, lines.length) : area.y
    lines.forEach((line, row) => {
      drawText(canvas, x, y + row, line, area.width)
    })
  }

  function centerX(area: Area, width: number): number {
    return area.x + Math.max(0, Math.floor((area.width - width) / 2))
  }

  function centerY(area: Area, height: number): number {
    return area.y + Math.max(0, Math.floor((area.height - height) / 2))
  }

  // Подсказка без рамки по центру области у нижнего края.
  function drawFooter(canvas: Canvas, area: Area, rows: readonly (readonly string[])[]): void {
    drawHint(canvas, area, buildHintText(rows))
  }

  // Подсказка запоминается и рисуется в конце обычным шрифтом (16px), даже если вкладка крупная.
  function drawHint(_canvas: Canvas, _area: Area, lines: string[] | undefined): void {
    state.hint = lines ?? []
  }

  // ---------- keyboard ----------
  function onKeyDown(ctx: AppContext, event: KeyboardEvent, settings: SettingsApi): void {
    state.ctx = ctx
    if (state.tab === null) {
      return
    }

    if (state.tab === TAB_SETTINGS) {
      settings.onKeyDown(ctx, event)
      return
    }

    if (state.tab === TAB_ARTS) {
      handleArtsKey(ctx, event)
    } else if (state.tab === TAB_GAMES) {
      handleListKey(event, state.games, gamePrograms(ctx).length, (index) => {
        startGame(ctx, index)
      })
    } else if (state.tab === TAB_LINKS) {
      handleListKey(event, state.links, ASCII_LINKS.length, (index) => {
        openLink(index)
      })
    }
  }

  // Стрелки подсвечивают пункт, Enter запускает подсвеченный. Home/End/PageUp/PageDown/пробел
  // работают как навигация по списку, поэтому браузер ими страницу не прокручивает.
  function handleListKey(
    event: KeyboardEvent,
    list: ListState,
    count: number,
    activate: (index: number) => void,
  ): void {
    if (!count) {
      return
    }

    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      list.hover = -1
      list.kbd = true
      list.index = event.key === 'Home' ? 0 : count - 1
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
      list.hover = -1
      if (!list.kbd) {
        list.kbd = true
        list.index = forward ? 0 : count - 1
      } else {
        list.index = (list.index + (forward ? 1 : -1) + count) % count
      }
    } else if (event.key === 'Enter' && list.kbd) {
      event.preventDefault()
      activate(list.index)
    }
  }

  function handleArtsKey(ctx: AppContext, event: KeyboardEvent): void {
    const view = state.arts
    const layout = view.layout
    if (!layout) {
      return
    }

    const page = Math.max(1, view.viewHeight - 1)
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowRight':
      case 'ArrowUp':
      case 'ArrowDown':
        event.preventDefault()
        moveArtSelection(view, layout, event.key)
        break
      case 'Enter':
        event.preventDefault()
        if (view.active >= 0) {
          openArt(ctx, view.active)
        }
        break
      case 'Escape':
        view.active = -1
        break
      case 'PageDown':
        event.preventDefault()
        setScrollTarget(view.target + page)
        break
      // Пробел — та же страница вниз, Shift+пробел — вверх: браузерный скролл
      // страницы при этом не срабатывает (клавиши обработаны проектом).
      case ' ':
        event.preventDefault()
        setScrollTarget(view.target + (event.shiftKey ? -page : page))
        break
      case 'PageUp':
        event.preventDefault()
        setScrollTarget(view.target - page)
        break
      case 'Home':
        event.preventDefault()
        setScrollTarget(0)
        break
      case 'End':
        event.preventDefault()
        setScrollTarget(maxScrollOf())
        break
      default:
    }
  }

  // Стрелки двигают выбор к ближайшему арту в этом направлении (по центрам карточек).
  function moveArtSelection(view: ArtViewState, layout: ArtLayout, key: string): void {
    const boxes = layout.boxes
    if (!boxes.length) {
      return
    }

    const current = boxes.find((box) => box.index === view.active)
    if (!current) {
      const first = boxes.find((box) => box.y + box.h > view.target) ?? boxes[0]
      if (!first) return
      view.active = first.index
      scrollToBox(view, first)
      return
    }

    const cx = current.x + current.w / 2
    const cy = current.y + current.h / 2
    const selection: { target: ArtBox | null } = { target: null }
    let best = Infinity
    boxes.forEach((box) => {
      if (box === current) {
        return
      }
      const dx = box.x + box.w / 2 - cx
      const dy = box.y + box.h / 2 - cy
      const along =
        key === 'ArrowRight' ? dx : key === 'ArrowLeft' ? -dx : key === 'ArrowDown' ? dy : -dy
      const across = key === 'ArrowLeft' || key === 'ArrowRight' ? dy : dx
      if (along <= 0) {
        return
      }
      // Экранные клетки вдвое выше своей ширины: вертикальный сдвиг весит вдвое больше.
      const score = along + 2 * Math.abs(across)
      if (score < best) {
        best = score
        selection.target = box
      }
    })

    const target = selection.target
    if (target) {
      view.active = target.index
      scrollToBox(view, target)
    }
  }

  function scrollToBox(view: ArtViewState, box: ArtBox): void {
    // Клавиатурная навигация считается от цели: быстрые нажатия складываются.
    const top = view.target
    if (box.y < top) {
      setScrollTarget(box.y)
    } else if (box.y + box.h > top + view.viewHeight) {
      setScrollTarget(Math.min(box.y, box.y + box.h - view.viewHeight))
    }
  }

  // ---------- mouse ----------
  function onPointerMove(ctx: AppContext, event: PointerEventLike): void {
    state.ctx = ctx
    if (state.drag) {
      if (event.pointerId !== undefined && event.pointerId !== state.drag.pointerId) {
        return
      }
      const drag = state.drag
      const charHeight = ctx.measureSpan?.getBoundingClientRect().height ?? 16
      const rows = scrollRowsForDrag(event.clientY - drag.startY, charHeight)
      const next = clampScroll(drag.startScroll + rows, maxScrollOf())
      const now = performance.now()
      drag.velocity = sampleVelocity(
        drag.velocity,
        next - drag.lastScroll,
        (now - drag.lastTime) / 1000,
      )
      drag.lastScroll = next
      drag.lastTime = now
      // Палец ведёт список 1:1 (дробно), анимация и инерция включаются после отпускания.
      state.arts.scroll = next
      state.arts.target = next
      event.preventDefault()
      return
    }

    const cell = getTerminalCell(ctx, event.clientX, event.clientY)
    const hit = cell ? hitTest(cell) : null
    state.arts.active = hit?.kind === 'art' ? hit.index : -1
    state.games.hover = hit?.kind === 'game' ? hit.index : -1
    state.links.hover = hit?.kind === 'link' ? hit.index : -1
    state.tabHover = state.layout?.compact && hit?.kind === 'tab' ? hit.index : -1
    state.games.kbd = false
    state.links.kbd = false

    let overSetting = false
    if (state.settings) {
      const contentX = state.layout?.contentX ?? CONTENT_X
      const inContent = cell !== null && state.tab === TAB_SETTINGS && cell.col >= contentX
      overSetting = state.settings.pointerMove(ctx, inContent ? cell : null)
    }
    ctx.setCursor(hit || overSetting ? 'pointer' : 'default')
  }

  function onPointerDown(ctx: AppContext, event: PointerEventLike, settings: SettingsApi): void {
    state.ctx = ctx
    if (event.button !== 0) {
      return
    }

    const cell = getTerminalCell(ctx, event.clientX, event.clientY)
    const hit = cell ? hitTest(cell) : null
    if (!hit) {
      const contentX = state.layout?.contentX ?? CONTENT_X
      const local = cell && state.tab === TAB_SETTINGS && cell.col >= contentX ? cell : null
      if (local && settings.pointerDown(ctx, local)) {
        event.preventDefault()
      }
      return
    }

    event.preventDefault()
    if (hit.kind === 'art' && cell) {
      // Мышь открывает сразу, как раньше; на тач-экранах открытие откладываем до pointerup,
      // чтобы короткий свайп прокручивал список.
      if (event.pointerType === undefined || event.pointerType === 'mouse') {
        openArt(ctx, hit.index)
        return
      }
      stopAnimation()
      const now = performance.now()
      state.drag = {
        pointerId: event.pointerId ?? 0,
        startX: event.clientX,
        startY: event.clientY,
        startScroll: state.arts.scroll,
        startCell: cell,
        time: now,
        lastScroll: state.arts.scroll,
        lastTime: now,
        velocity: 0,
      }
      return
    }

    switch (hit.kind) {
      case 'tab':
        selectTab(ctx, hit.index)
        break
      case 'game':
        startGame(ctx, hit.index)
        break
      case 'link':
        openLink(hit.index)
        break
      default:
    }
  }

  function onPointerUp(ctx: AppContext, event: PointerEventLike): void {
    const drag = state.drag
    if (!drag) {
      return
    }
    if (event.pointerId !== undefined && event.pointerId !== drag.pointerId) {
      return
    }
    state.drag = null
    const end = { x: event.clientX, y: event.clientY, time: performance.now() }
    if (!isTapGesture({ x: drag.startX, y: drag.startY, time: drag.time }, end)) {
      // Инерция после свайпа: та же экспонента, только с более длинной постоянной.
      if (!reducedMotion()) {
        setScrollTarget(flingTarget(state.arts.scroll, drag.velocity, maxScrollOf()), FLING_TAU)
      }
      return
    }
    const hit = hitTest(drag.startCell)
    if (hit?.kind === 'art') {
      event.preventDefault()
      openArt(ctx, hit.index)
    }
  }

  // Что находится под клеткой терминала.
  function hitTest(cell: TerminalCell): LauncherHit | null {
    const tab = state.tabs.find((rect) => containsCell(rect, cell))
    if (tab) {
      return { kind: 'tab', index: tab.index }
    }

    const hits = state.hits
    if (!hits) {
      return null
    }

    if (hits.arts) {
      const { area, boxes, scroll } = hits.arts
      const inside =
        cell.col >= area.x &&
        cell.col < area.x + area.width &&
        cell.row >= area.y &&
        cell.row < area.y + area.height
      if (inside) {
        const x = cell.col - area.x
        const y = cell.row - area.y + scroll
        const box = boxes.find(
          (item) => x >= item.x && x < item.x + item.w && y >= item.y && y < item.y + item.h,
        )
        return box ? { kind: 'art', index: box.index } : null
      }
    }

    if (hits.games) {
      const { x, y, placements } = hits.games
      const found = placements.find(
        (placement) =>
          cell.col >= x + placement.x &&
          cell.col < x + placement.x + placement.width &&
          cell.row >= y + placement.y &&
          cell.row < y + placement.y + placement.height,
      )
      if (found) {
        return { kind: 'game', index: found.index }
      }
    }

    if (hits.links) {
      const { x, y, width, count } = hits.links
      const index = cell.row - y
      if (cell.col >= x && cell.col < x + width && index >= 0 && index < count) {
        return { kind: 'link', index }
      }
    }

    return null
  }

  function onWheel(ctx: AppContext, event: PointerEventLike): void {
    event.preventDefault()
    if (state.tab === TAB_SETTINGS && state.settings) {
      state.settings.onWheel(ctx, Math.sign(event.deltaY ?? 0))
      return
    }

    const view = state.arts
    if (state.tab !== TAB_ARTS || !view.layout) {
      return
    }

    const charHeight = ctx.measureSpan?.getBoundingClientRect().height ?? 16
    const rows = wheelScrollRows(
      event.deltaY ?? 0,
      event.deltaMode ?? 0,
      charHeight,
      Math.max(1, view.viewHeight - 1),
    )
    if (rows === 0) {
      return
    }
    state.drag = null
    setScrollTarget(view.target + rows)
  }

  // Кадр анимации: дробная позиция догоняет цель экспоненциальным сглаживанием.
  function tick(_ctx: AppContext, deltaSeconds: number): boolean {
    const view = state.arts
    if (state.tab !== TAB_ARTS || !view.layout) {
      return false
    }
    if (reducedMotion()) {
      if (view.scroll === view.target) {
        return false
      }
      view.scroll = view.target
      return true
    }
    const next = approachScroll(view.scroll, view.target, deltaSeconds, view.tau)
    if (next.value === view.scroll) {
      return false
    }
    view.scroll = next.value
    if (next.done) {
      view.tau = SCROLL_TAU
    }
    return true
  }

  // ---------- actions ----------
  function openArt(ctx: AppContext, index: number): void {
    if (ASCII_ARTS[index]) {
      ctx.setCursor('default')
      state.arts.active = index
      ctx.openProgram('artview', [ASCII_ARTS, index])
    }
  }

  function startGame(ctx: AppContext, index: number): void {
    const program = gamePrograms(ctx)[index]
    if (program) {
      ctx.setCursor('default')
      state.games.index = index
      state.games.kbd = false
      ctx.openProgram(program.id)
    }
  }

  function openLink(index: number): void {
    const link = ASCII_LINKS[index]
    if (link && /^https?:\/\//i.test(link.url)) {
      window.open(link.url, '_blank', 'noopener,noreferrer')
    }
  }

  return {
    render,
    tick,
    onKeyDown,
    onPointerMove,
    onPointerDown,
    onPointerUp,
    onWheel,
    renderSidebar,
    renderCompactChrome,
    hitChrome,
    onChromePointerMove,
    openTab,
    serialize,
    restore,
    reset,
  }
}

function containsCell(rect: TabRect, cell: TerminalCell): boolean {
  return (
    cell.row >= rect.row &&
    cell.row < rect.row + rect.height &&
    cell.col >= rect.col &&
    cell.col < rect.col + rect.width
  )
}

// ---------- canvas helpers ----------
function createCanvas(cols: number, rows: number): Canvas {
  return Array.from({ length: rows }, () => new Array<string>(cols).fill(' '))
}

function drawText(canvas: Canvas, x: number, y: number, text: string, maxWidth = Infinity): void {
  if (y < 0 || y >= canvas.length) {
    return
  }

  const row = canvas[y]
  if (!row) return
  const limit = Math.min(row.length, x + maxWidth)
  const chars = Array.from(text)
  for (let index = 0; index < chars.length; index += 1) {
    const px = x + index
    if (px < 0) {
      continue
    }
    if (px >= limit) {
      break
    }
    const char = chars[index]
    if (char !== undefined) row[px] = char
  }
}

function addMark(marks: Mark[], row: number, from: number, to: number, cls: string): void {
  if (to > from) {
    marks.push({ row, from, to, cls })
  }
}

function padText(text: string, width: number): string {
  return text + ' '.repeat(Math.max(0, width - textLength(text)))
}
