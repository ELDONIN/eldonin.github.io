import type { CSSProperties } from 'react'
import { BOX_SINGLE, textLength } from './core'
import type { Mark } from './types'

// Карточки главного меню: название в верхней рамке и мини-арт одного габарита.
// Используются вкладками GAMES и SETTINGS, а также панелью Reset data.

export const CARD_ART_WIDTH = 16
export const CARD_ART_HEIGHT = 8
export const CARD_WIDTH = 22
export const CARD_HEIGHT = CARD_ART_HEIGHT + 4
export const CARD_GAP = 1
export const CARD_ROW_GAP = 1
export const CARD_HEADER_ROWS = 3

const CARD_INNER = CARD_WIDTH - 2
const CARD_ART_INSET = 2

export type CardId = 'render3d' | 'gameoflife' | 'snake' | 'color' | 'reset'

const TRASH_ART = [
  '       ▄▄▄       ',
  '  ▀▀▀▀▀▀▀▀▀▀▀▀▀  ',
  '   █ █ █ █ █ █   ',
  '   █ █ █ █ █ █   ',
  '   █ █ █ █ █ █   ',
  '   █ █ █ █ █ █   ',
  '   █ █ █ █ █ █   ',
  '   ▀▀▀▀▀▀▀▀▀▀▀   ',
] as const

// Все мини-арты занимают один бокс 16x8; короткие строки центрируются при сборке.
export const CARD_ARTS = {
  render3d: [
    '▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄',
    '█▀▄          ▄▀█',
    '█  █▄▄▄▄▄▄▄▄█  █',
    '█   █      █   █',
    '█   █      █   █',
    '█  █▀▀▀▀▀▀▀▀█  █',
    '█▄▀          ▀▄█',
    '▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀',
  ],
  gameoflife: [
    '                ',
    '   █            ',
    '    █           ',
    '  ███      █    ',
    '          █ █   ',
    '          █ █   ',
    '           █    ',
    '                ',
  ],
  snake: [
    '                ',
    '     o  @####   ',
    '            #   ',
    '            #   ',
    '  ####      #   ',
    '  #  ########   ',
    '  #             ',
    '                ',
  ],
  color: [
    ' ███████████████  ',
    ' ███████████████  ',
    ' ░░░░░░░░░░░░░░░  ',
    ' ░░░░░░░░░░░░░░░  ',
    ' ▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒  ',
    ' ▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒  ',
    ' ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓  ',
    ' ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓  ',
  ],
  reset: TRASH_ART,
} satisfies Record<CardId, readonly string[]>

// Арт по id программы/раздела; неизвестный id даёт пустой бокс.
export function cardArt(id: string): readonly string[] {
  return id in CARD_ARTS ? CARD_ARTS[id as CardId] : []
}

export interface CardItem {
  title: string
  art: readonly string[]
}

export interface CardPlacement {
  index: number
  x: number
  y: number
  width: number
  height: number
}

export interface CardGrid {
  lines: string[]
  marks: Mark[]
  placements: CardPlacement[]
  width: number
  height: number
  columns: number
}

// Сетка карточек по ширине области: 3 в ряд на десктопе, 2 или 1 в компактном режиме.
export function buildCardGrid(items: readonly CardItem[], maxWidth: number, hot: number): CardGrid {
  if (!items.length) {
    return { lines: [], marks: [], placements: [], width: 0, height: 0, columns: 0 }
  }

  const columns = Math.max(
    1,
    Math.min(
      items.length,
      Math.floor((Math.max(CARD_WIDTH, maxWidth) + CARD_GAP) / (CARD_WIDTH + CARD_GAP)),
    ),
  )
  const rows = Math.ceil(items.length / columns)
  const width = columns * CARD_WIDTH + (columns - 1) * CARD_GAP
  const height = rows * CARD_HEIGHT + (rows - 1) * CARD_ROW_GAP
  const blocks = items.map((item, index) => buildCard(item, index === hot))
  const lines: string[] = []
  const marks: Mark[] = []
  const placements: CardPlacement[] = []

  for (let row = 0; row < rows; row += 1) {
    const top = lines.length
    for (let line = 0; line < CARD_HEIGHT; line += 1) {
      const parts: string[] = []
      for (let column = 0; column < columns; column += 1) {
        const index = row * columns + column
        parts.push(blocks[index]?.[line] ?? ' '.repeat(CARD_WIDTH))
      }
      lines.push(parts.join(' '.repeat(CARD_GAP)))
    }

    if (hot >= 0) {
      for (let column = 0; column < columns; column += 1) {
        const index = row * columns + column
        if (index !== hot) continue
        const x = column * (CARD_WIDTH + CARD_GAP)
        for (let header = 0; header < CARD_HEADER_ROWS; header += 1) {
          marks.push({ row: top + header, from: x, to: x + CARD_WIDTH, style: barStyle(header) })
        }
      }
    }

    for (let column = 0; column < columns; column += 1) {
      const index = row * columns + column
      if (index >= items.length) continue
      placements.push({
        index,
        x: column * (CARD_WIDTH + CARD_GAP),
        y: top,
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
      })
    }
    if (row < rows - 1) lines.push('')
  }

  return { lines, marks, placements, width, height, columns }
}

function buildCard(item: CardItem, hot: boolean): string[] {
  const b = BOX_SINGLE
  const title = Array.from(item.title)
    .slice(0, CARD_INNER - 2)
    .join('')
  const titleText = ` ${padText(title, CARD_INNER - 2)} `
  const artWidth = Math.min(
    CARD_ART_WIDTH,
    Math.max(0, ...item.art.map((line) => textLength(line))),
  )
  const blockLeft = Math.max(0, Math.floor((CARD_ART_WIDTH - artWidth) / 2))
  const lines = [
    hot ? ' '.repeat(CARD_WIDTH) : `${b.tl}${b.h.repeat(CARD_INNER)}${b.tr}`,
    hot ? ` ${titleText} ` : `${b.v}${titleText}${b.v}`,
    hot ? ' '.repeat(CARD_WIDTH) : `${b.lt}${b.h.repeat(CARD_INNER)}${b.rt}`,
  ]
  for (let row = 0; row < CARD_ART_HEIGHT; row += 1) {
    lines.push(`${b.v}${artLine(item.art[row] ?? '', blockLeft)}${b.v}`)
  }
  lines.push(`${b.bl}${b.h.repeat(CARD_INNER)}${b.br}`)
  return lines
}

function padText(text: string, width: number): string {
  return text + ' '.repeat(Math.max(0, width - textLength(text)))
}

// Плашка шапки карточки: row 0 - нижняя половина клеток, 1 - целиком, 2 - верхняя половина.
export function barStyle(row: number): CSSProperties {
  const height = row === 1 ? '100%' : '50%'
  const position = row === 0 ? '100%' : '0'
  return {
    color: row === 1 ? 'var(--bg)' : undefined,
    backgroundImage: 'linear-gradient(var(--text),var(--text))',
    backgroundRepeat: 'no-repeat',
    backgroundSize: `calc(100% - 1ch) ${height}`,
    backgroundPosition: `0.5ch ${position}`,
  }
}

function artLine(line: string, blockLeft: number): string {
  const chars = Array.from(line).slice(0, CARD_ART_WIDTH - blockLeft)
  const right = CARD_ART_WIDTH - blockLeft - chars.length
  return `${' '.repeat(CARD_ART_INSET)}${' '.repeat(blockLeft)}${chars.join('')}${' '.repeat(right)}${' '.repeat(CARD_ART_INSET)}`
}
