import type {
  ComposedView,
  Hit,
  Mark,
  Row,
  Segment,
  StorageLike,
  TerminalMeasure,
  ViewBlock,
} from './types'

// Общие константы, работа с localStorage, текстовые утилиты и псевдографика окон.

// ---------- constants ----------
export const PALETTE = ' .,-~:;*=#$@'
export const AUTO_RESUME_MS = 0
export const UI_INSET_TOP = 1
export const UI_INSET_LEFT = 2
// Шрифт терминала всегда 16px; знакоместо 8x16.
export const FONT_CHAR_HEIGHT = 16

// Размер шрифта, при котором знакоместо 8x16 попадает в целые физические пиксели:
// ширина клетки равна половине кегля, поэтому подбираем чётную высоту в device px.
export function resolveCellFontSize(dpr: number): number {
  const safeDpr = Number.isFinite(dpr) && dpr > 0 ? dpr : 1
  const cellWidthDevice = Math.max(1, Math.round((FONT_CHAR_HEIGHT / 2) * safeDpr))
  return (cellWidthDevice * 2) / safeDpr
}
export const STORAGE_PREFIX = 'ascii_os_'
export const STORAGE_KEYS = {
  console: 'ascii_os_console_settings',
  figures: 'ascii_os_figure_settings',
  gameoflife: 'ascii_os_game_of_life_state',
  render3d: 'ascii_os_render3d_state',
  snake: 'ascii_os_snake_state',
  schemes: 'ascii_os_color_schemes',
  ui: 'ascii_os_ui_state',
}
export const NAMED_COLORS = {
  green: '#00ff00',
  blue: '#3a7bff',
  gray: '#9a9a9a',
  white: '#ffffff',
  black: '#000000',
  yellow: '#ffe066',
  red: '#ff4d4d',
  purple: '#b266ff',
  cyan: '#33e0ff',
  orange: '#ff9933',
}
export const NAMED_COLOR_ORDER = Object.keys(NAMED_COLORS)
export const DRAG_BUTTON = {
  ROTATE: 0,
  PAN_MIDDLE: 1,
  PAN_RIGHT: 2,
}
export const DEFAULT_VIEW_STATE = {
  panX: 0,
  panY: 0,
  zoom: 6.5,
}
export const DEFAULT_CONSOLE_COLORS = {
  // Calm
  text: '#f8f3c9',
  background: '#006a74',
}

// ---------- storage ----------
function getStorage(): StorageLike | null {
  return typeof window === 'undefined' ? null : window.localStorage
}

// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- generic нужен вызывающему коду для типизации JSON из localStorage
export function readStorageJson<T = unknown>(
  key: string,
  storage: StorageLike | null = getStorage(),
): T | null {
  if (!storage) return null
  try {
    const raw = storage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

export function writeStorageJson(
  key: string,
  value: unknown,
  storage: StorageLike | null = getStorage(),
): void {
  if (!storage) return
  try {
    storage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore storage failures and keep the app usable.
  }
}

export function removeStorageKey(key: string, storage: StorageLike | null = getStorage()): void {
  if (!storage) return
  try {
    storage.removeItem(key)
  } catch {
    // Ignore storage failures.
  }
}

export function clearStoragePrefix(
  prefix: string,
  storage: StorageLike | null = getStorage(),
): void {
  if (!storage) return
  try {
    const keys: string[] = []
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index)
      if (key && key.startsWith(prefix)) {
        keys.push(key)
      }
    }
    keys.forEach((key) => {
      storage.removeItem(key)
    })
  } catch {
    // Ignore storage failures.
  }
}

// ---------- text ----------
// Длина в символах Unicode, а не в UTF-16 единицах.
export function textLength(text: string): number {
  return Array.from(text).length
}

export function insetTextLines(lines: readonly string[], topInset = 0, leftInset = 0): string[] {
  const insetLines: string[] = []
  const leftPadding = ' '.repeat(Math.max(0, leftInset))

  for (let index = 0; index < topInset; index += 1) {
    insetLines.push('')
  }

  lines.forEach((line) => {
    insetLines.push(`${leftPadding}${line}`)
  })

  return insetLines
}

// Клетка терминала (col, row) под указателем.
// raw=true - абсолютная клетка экрана, иначе от левого края правой области при запущенной игре.
export function getTerminalCell(
  ctx: TerminalMeasure,
  clientX: number,
  clientY: number,
  raw = false,
): { col: number; row: number } | null {
  const rect = ctx.terminal.getBoundingClientRect()
  if (!ctx.measureSpan) return null
  const style = getComputedStyle(ctx.terminal)
  const paddingX = Number.parseFloat(style.paddingLeft) || 0
  const paddingY = Number.parseFloat(style.paddingTop) || 0
  const charRect = ctx.measureSpan.getBoundingClientRect()
  const charWidth = Math.max(1, charRect.width)
  const charHeight = Math.max(1, charRect.height)
  const rowOffset = raw ? 0 : (ctx.contentOffsetRows ?? 0)
  return {
    col:
      Math.floor((clientX - rect.left - paddingX) / charWidth) - (raw ? 0 : ctx.contentOffsetCols),
    row: Math.floor((clientY - rect.top - paddingY) / charHeight) - rowOffset,
  }
}

// Клавиша окна настроек: S, в том числе в русской раскладке.
export function isSettingsKey(event: KeyboardEvent): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey) {
    return false
  }
  return (
    event.code === 'KeyS' ||
    event.key === 's' ||
    event.key === 'S' ||
    event.key === 'ы' ||
    event.key === 'Ы'
  )
}

// ---------- window pseudographics ----------
// Общая псевдографика окон (символы CP437, есть в VGA-шрифте).

export const BOX_SINGLE = {
  tl: '┌',
  tr: '┐',
  bl: '└',
  br: '┘',
  h: '─',
  v: '│',
  lt: '├',
  rt: '┤',
  tt: '┬',
  bt: '┴',
  x: '┼',
}

export const BOX_DOUBLE = {
  tl: '╔',
  tr: '╗',
  bl: '╚',
  br: '╝',
  h: '═',
  v: '║',
  lt: '╠',
  rt: '╣',
  tt: '╦',
  bt: '╩',
  x: '╬',
}

export const SLIDER_FILL = '█'
export const SLIDER_EMPTY = '░'

// Верх/шапка/разделитель таблицы menuTable перед первым пунктом.
export const MENU_TABLE_ITEMS_OFFSET = 3

export function centerPad(text: string, width: number): string {
  if (text.length >= width) {
    return text
  }
  const left = Math.floor((width - text.length) / 2)
  return `${' '.repeat(left)}${text}${' '.repeat(width - text.length - left)}`
}

export function centerText(text: string, width: number): string {
  if (text.length >= width) {
    return text
  }
  return `${' '.repeat(Math.floor((width - text.length) / 2))}${text}`
}

export function centerLines(lines: readonly string[], width: number): string[] {
  return lines.map((line) => centerText(line, width))
}

// Двойная рамка с заголовком по центру. Полная ширина = innerWidth + 2.
export function titleBox(title: string, innerWidth = 36): string[] {
  const b = BOX_DOUBLE
  return [
    `${b.tl}${b.h.repeat(innerWidth)}${b.tr}`,
    `${b.v}${centerPad(title, innerWidth)}${b.v}`,
    `${b.bl}${b.h.repeat(innerWidth)}${b.br}`,
  ]
}

type TableCell = string | number | null | undefined

// Одинарная таблица. widths - ширины колонок без отступов.
export function buildTable(
  widths: readonly number[],
  header: readonly TableCell[] | null,
  rows: readonly (readonly TableCell[])[],
): string[] {
  const b = BOX_SINGLE
  const rule = (left: string, middle: string, right: string): string =>
    left + widths.map((width) => b.h.repeat(width + 2)).join(middle) + right
  const row = (cells: readonly TableCell[]): string =>
    b.v +
    cells
      .map((cell, index) => {
        const width = widths[index] ?? 0
        return ` ${String(cell ?? '')
          .padEnd(width)
          .slice(0, width)} `
      })
      .join(b.v) +
    b.v

  const lines = [rule(b.tl, b.tt, b.tr)]
  if (header) {
    lines.push(row(header))
    lines.push(rule(b.lt, b.x, b.rt))
  }
  rows.forEach((cells) => lines.push(row(cells)))
  lines.push(rule(b.bl, b.bt, b.br))
  return lines
}

// Таблица подсказок с единичной границей. Ячейка "КЛАВИША - пояснение":
// сначала клавиша, потом пояснение; клавиши в колонке выравниваются.
// Ячейка без " - " выводится как есть (например, очки).
export function buildHintTable(
  rows: readonly (readonly string[])[],
  options: { width?: number } = {},
): string[] {
  const columnCount = rows.reduce((max, row) => Math.max(max, row.length), 0)
  const parsedRows = rows.map((row) => row.map(parseHintCell))
  const keyWidths = new Array<number>(columnCount).fill(0)

  parsedRows.forEach((row) => {
    row.forEach((cell, index) => {
      if (cell.desc !== null) {
        keyWidths[index] = Math.max(keyWidths[index] ?? 0, cell.key.length)
      }
    })
  })

  const cellRows: string[][] = parsedRows.map((row) => {
    const cells: string[] = []
    for (let index = 0; index < columnCount; index += 1) {
      const cell = row[index]
      if (!cell) {
        cells.push('')
      } else if (cell.desc === null) {
        cells.push(cell.key)
      } else {
        cells.push(`${cell.key.padEnd(keyWidths[index] ?? 0)} - ${cell.desc}`)
      }
    }
    return cells
  })

  const widths = new Array<number>(columnCount).fill(0)
  cellRows.forEach((cells) => {
    cells.forEach((cell, index) => {
      widths[index] = Math.max(widths[index] ?? 0, cell.length)
    })
  })

  // options.width - общая ширина таблицы; лишнее место делится между колонками.
  if (options.width !== undefined && columnCount > 0) {
    const total = widths.reduce((sum, width) => sum + width, 0) + columnCount * 3 + 1
    const extra = options.width - total
    if (extra > 0) {
      const each = Math.floor(extra / columnCount)
      for (let index = 0; index < columnCount; index += 1) {
        widths[index] = (widths[index] ?? 0) + each
      }
      widths[columnCount - 1] = (widths[columnCount - 1] ?? 0) + extra - each * columnCount
    }
  }

  return buildTable(widths, null, cellRows)
}

function parseHintCell(cell: string): { key: string; desc: string | null } {
  const at = cell.indexOf(' - ')
  if (at < 0) {
    return { key: cell, desc: null }
  }
  return { key: cell.slice(0, at), desc: cell.slice(at + 3) }
}

// Нумерованное меню: колонка "##" + колонка с названиями. Курсор - ">".
export function menuTable(
  header: string,
  labels: readonly string[],
  selectedIndex: number,
): string[] {
  const rows = labels.map((label, index) => [
    String(index + 1).padStart(2, '0'),
    `${index === selectedIndex ? '>' : ' '} ${label}`,
  ])
  return buildTable([2, 29], ['##', header], rows)
}

// Меню с группами на одном экране. Строки-заголовки групп не выбираются,
// нумерация пунктов сквозная. groups: [{ title, labels }].
export function groupedMenuTable(
  header: string,
  groups: readonly { title: string; labels: readonly string[] }[],
  selectedIndex: number,
): string[] {
  const b = BOX_SINGLE
  const widths = [2, 29]
  const rule = (left: string, middle: string, right: string): string =>
    left + widths.map((width) => b.h.repeat(width + 2)).join(middle) + right
  const row = (number: string, text: string): string =>
    `${b.v} ${number.padEnd(widths[0] ?? 0)} ${b.v} ${text.padEnd(widths[1] ?? 0).slice(0, widths[1] ?? 0)} ${b.v}`

  const lines = [rule(b.tl, b.tt, b.tr), row('##', header), rule(b.lt, b.x, b.rt)]
  let index = 0
  groups.forEach((group, groupIndex) => {
    if (groupIndex > 0) {
      lines.push(rule(b.lt, b.x, b.rt))
    }
    lines.push(row(BOX_DOUBLE.h.repeat(2), group.title))
    lines.push(rule(b.lt, b.x, b.rt))
    group.labels.forEach((label) => {
      lines.push(
        row(String(index + 1).padStart(2, '0'), `${index === selectedIndex ? '>' : ' '} ${label}`),
      )
      index += 1
    })
  })
  lines.push(rule(b.bl, b.bt, b.br))
  return lines
}

// Двойное окно с необязательным заголовком в верхней границе.
export function windowBox(
  title: string | null | undefined,
  content: readonly string[],
  options: { maxInner?: number; minInner?: number } = {},
): string[] {
  const b = BOX_DOUBLE
  const clipped =
    options.maxInner !== undefined
      ? content.map((line) => line.slice(0, options.maxInner))
      : content
  const head = title ? `${b.h} ${title} ` : ''
  const inner = Math.max(
    options.minInner ?? 0,
    head.length - 2,
    ...clipped.map((line) => line.length),
  )

  const lines = [`${b.tl}${head}${b.h.repeat(inner + 2 - head.length)}${b.tr}`]
  clipped.forEach((line) => {
    lines.push(`${b.v} ${line.padEnd(inner)} ${b.v}`)
  })
  lines.push(`${b.bl}${b.h.repeat(inner + 2)}${b.br}`)
  return lines
}

// Двойная рамка игрового поля шириной cols: верх, низ и символ боковой стенки.
export function fieldBorder(cols: number): { top: string; bottom: string; side: string } {
  const b = BOX_DOUBLE
  return {
    top: `${b.tl}${b.h.repeat(cols)}${b.tr}`,
    bottom: `${b.bl}${b.h.repeat(cols)}${b.br}`,
    side: b.v,
  }
}

// ---------- banners ----------
// Крупные заголовки (3 строки). Строки выравниваются до одной ширины.
function makeBanner(lines: readonly string[]): string[] {
  const width = Math.max(...lines.map((line) => line.length))
  return lines.map((line) => line.padEnd(width, ' '))
}

// ---------- tab banners ----------
// Буквы того же шрифта 3x3, из них собираются надписи вкладок.
const GLYPHS: Record<string, readonly string[]> = {
  A: ['█▀█', '█▀█', '▀ ▀'],
  C: ['█▀▀', '█  ', '▀▀▀'],
  E: ['█▀▀', '█▀▀', '▀▀▀'],
  G: ['█▀▀', '█ █', '▀▀▀'],
  I: ['▀█▀', ' █ ', '▀▀▀'],
  K: ['█ █', '█▀▄', '▀ ▀'],
  L: ['█  ', '█  ', '▀▀▀'],
  M: ['█▄█', '█ █', '▀ ▀'],
  N: ['█▀█', '█ █', '▀ ▀'],
  O: ['█▀█', '█ █', '▀▀▀'],
  R: ['█▀▄', '█▀▄', '▀ ▀'],
  S: ['█▀▀', '▀▀█', '▀▀▀'],
  T: ['▀█▀', ' █ ', ' ▀ '],
}

export function bannerFromWord(word: string): string[] {
  return [0, 1, 2].map((row) =>
    Array.from(word)
      .map((letter) => GLYPHS[letter]?.[row] ?? '')
      .join(' '),
  )
}

export const BANNERS = {
  title: makeBanner([
    '█▀█ █▀▀ █▀▀ ▀█▀ ▀█▀   █▀▀ █▀█ █   █   █▀▀ █▀▀ ▀█▀ ▀█▀ █▀█ █▀█',
    '█▀█ ▀▀█ █    █   █    █   █ █ █   █   █▀▀ █    █   █  █ █ █ █',
    '▀ ▀ ▀▀▀ ▀▀▀ ▀▀▀ ▀▀▀   ▀▀▀ ▀▀▀ ▀▀▀ ▀▀▀ ▀▀▀ ▀▀▀  ▀  ▀▀▀ ▀▀▀ ▀ ▀',
  ]),
  render3d: makeBanner([
    '█▀▄ █▀▀ █▀█ █▀▄ █▀▀ █▀▄   ▀▀█ █▀▄',
    '█▀▄ █▀▀ █ █ █ █ █▀▀ █▀▄    ▀▄ █ █',
    '▀ ▀ ▀▀▀ ▀ ▀ ▀▀  ▀▀▀ ▀ ▀   ▀▀  ▀▀ ',
  ]),
  gameoflife: makeBanner([
    '█▀▀ █▀█ █▄█ █▀▀   █▀█ █▀▀   █   ▀█▀ █▀▀ █▀▀',
    '█ █ █▀█ █ █ █▀▀   █ █ █▀▀   █    █  █▀▀ █▀▀',
    '▀▀▀ ▀ ▀ ▀ ▀ ▀▀▀   ▀▀▀ ▀     ▀▀▀ ▀▀▀ ▀   ▀▀▀',
  ]),
  snake: makeBanner(['█▀▀ █▀█ █▀█ █ █ █▀▀', '▀▀█ █ █ █▀█ █▀▄ █▀▀', '▀▀▀ ▀ ▀ ▀ ▀ ▀ ▀ ▀▀▀']),
  ascii: bannerFromWord('ASCII'),
  collection: bannerFromWord('COLLECTION'),
  arts: bannerFromWord('ARTS'),
  games: bannerFromWord('GAMES'),
  settings: bannerFromWord('SETTINGS'),
  links: bannerFromWord('LINKS'),
} satisfies Record<string, string[]>

// Пункт меню: заголовок, выбранный обводится рамкой. Высота всегда ITEM_HEIGHT,
// чтобы список не прыгал. minWidth выравнивает рамки разных пунктов по ширине.
export const ITEM_HEIGHT = 5

export function bannerItem(banner: readonly string[], selected: boolean, minWidth = 0): string[] {
  const width = Math.max((banner[0]?.length ?? 0) + 4, minWidth)
  const inner = banner.map((line) => line.padEnd(width - 4, ' '))
  if (!selected) {
    const blank = ' '.repeat(width)
    return [blank, ...inner.map((line) => `  ${line}  `), blank]
  }

  return [`█${'▀'.repeat(width - 2)}█`, ...inner.map((line) => `█ ${line} █`), '▀'.repeat(width)]
}

// ---------- structured rows ----------
// Символы, которые есть в VGA-шрифте (кодовая страница 437). Любой другой символ
// (например ¦ — ‾ в артах) браузер рисует запасным шрифтом, а у него другая ширина
// знакоместа, поэтому строка получается чуть шире или уже и правая граница "уезжает"
// на долю символа. Такие символы помечаются cw и рендерятся шириной 1ch.
const CP437_HIGH =
  'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■\u00a0'
const VGA_SAFE = new Set(Array.from(CP437_HIGH))

function isVgaSafe(char: string): boolean {
  return (char.codePointAt(0) ?? 0) < 127 || VGA_SAFE.has(char)
}

function appendChars(segments: Segment[], chars: readonly string[], mark?: Mark): void {
  let plain = ''

  const flushPlain = (): void => {
    if (!plain) return
    segments.push({ text: plain, cls: mark?.cls, style: mark?.style })
    plain = ''
  }

  chars.forEach((char) => {
    if (isVgaSafe(char)) {
      plain += char
      return
    }
    flushPlain()
    segments.push({ text: char, cls: mark?.cls, cw: true, style: mark?.style })
  })

  flushPlain()
}

function buildRow(line: string, marks: readonly Mark[]): Row {
  const chars = Array.from(line)
  if (!marks.length) {
    const segments: Segment[] = []
    appendChars(segments, chars)
    return { segments }
  }

  marks.forEach((mark) => {
    while (chars.length < mark.to) chars.push(' ')
  })

  const segments: Segment[] = []
  let pos = 0
  ;[...marks]
    .sort((a, b) => a.from - b.from)
    .forEach((mark) => {
      const from = Math.max(pos, Math.max(0, mark.from))
      const to = Math.min(mark.to, chars.length)
      if (to <= from) return
      appendChars(segments, chars.slice(pos, from))
      appendChars(segments, chars.slice(from, to), mark)
      pos = to
    })
  appendChars(segments, chars.slice(pos))
  return { segments }
}

/** Строки канваса + marks -> сегменты для React. Без HTML и без dangerouslySetInnerHTML. */
export function buildRows(lines: readonly string[], marks: readonly Mark[] = []): Row[] {
  const byRow = new Map<number, Mark[]>()
  marks.forEach((mark) => {
    const rowMarks = byRow.get(mark.row)
    if (rowMarks) {
      rowMarks.push(mark)
    } else {
      byRow.set(mark.row, [mark])
    }
  })

  return lines.map((line, index) => buildRow(line, byRow.get(index) ?? []))
}

export function textToRows(lines: readonly string[]): Row[] {
  return buildRows(lines)
}

export function emptyRow(): Row {
  return { segments: [] }
}

export function concatRows(left: Row, right: Row): Row {
  return { segments: [...left.segments, ...right.segments] }
}

// ---------- hints and views ----------
// Подсказка без рамки: ячейки строки через 4 пробела.
export function buildHintText(
  rows: readonly (readonly (string | false | null | undefined)[])[],
  gap = 4,
): string[] {
  return rows.map((row) =>
    row
      .filter((cell): cell is string => typeof cell === 'string' && cell !== '')
      .join(' '.repeat(gap)),
  )
}

// Выбор стрелками: пока выбора нет (active=false), первое нажатие выбирает крайний пункт.
export function stepIndex(index: number, count: number, dir: number, active: boolean): number {
  if (!active) {
    return dir > 0 ? 0 : count - 1
  }
  return (index + dir + count) % count
}

// Склеивает блоки { lines, marks?, hits?, left? } в один вид; блоки выравниваются
// по центру самого широкого. Отметки и зоны мыши смещаются вместе с блоком.
export function composeView<Action = unknown>(
  blocks: readonly ViewBlock<Action>[],
): ComposedView<Action> {
  const widthOf = (block: ViewBlock<Action>): number =>
    Math.max(0, ...block.lines.map((line) => Array.from(line).length))
  const width = Math.max(0, ...blocks.map(widthOf))
  const lines: string[] = []
  const marks: Mark[] = []
  const hits: Hit<Action>[] = []

  blocks.forEach((block) => {
    const dx = block.left ? 0 : Math.floor((width - widthOf(block)) / 2)
    const top = lines.length
    block.lines.forEach((line) => lines.push(' '.repeat(dx) + line))
    ;(block.marks ?? []).forEach((mark) => {
      marks.push({ ...mark, row: mark.row + top, from: mark.from + dx, to: mark.to + dx })
    })
    ;(block.hits ?? []).forEach((hit) => {
      hits.push({ ...hit, row: hit.row + top, from: hit.from + dx, to: hit.to + dx })
    })
  })

  return { lines, marks, hits, width }
}
