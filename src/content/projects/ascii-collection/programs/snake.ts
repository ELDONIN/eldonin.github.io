import {
  BANNERS,
  UI_INSET_LEFT,
  UI_INSET_TOP,
  buildHintTable,
  buildHintText,
  buildRows,
  centerText,
  fieldBorder,
} from '../core'
import type { AppContext, Mark, Program, ProgramOutput } from '../types'

type Direction = 'up' | 'down' | 'left' | 'right'

interface Point {
  x: number
  y: number
}

interface SnakeState {
  cols: number
  rows: number
  snake: Point[]
  direction: Direction
  pendingDirection: Direction
  food: Point | null
  score: number
  bestScore: number
  running: boolean
  gameOver: boolean
  won: boolean
  lastStepAt: number
  stepIntervalMs: number
}

function createSnakeState(): SnakeState {
  return {
    cols: 0,
    rows: 0,
    snake: [],
    direction: 'right',
    pendingDirection: 'right',
    food: null,
    score: 0,
    bestScore: 0,
    running: false,
    gameOver: false,
    won: false,
    lastStepAt: 0,
    stepIntervalMs: 120,
  }
}

const DIRECTION_VECTORS: Record<Direction, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
}

const OPPOSITE_DIRECTIONS: Record<Direction, Direction> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
}

export function createSnakeProgram(): Program<SnakeState> {
  return {
    id: 'snake',
    label: 'Snake',
    createState: createSnakeState,
    enter,
    leave,
    serializeState,
    restoreState,
    render,
    tick,
    onKeyDown,
  }
}

function enter(programState: SnakeState, ctx: AppContext): void {
  ensureBoard(programState, ctx)
  if (!programState.snake.length) {
    resetRound(programState)
  }
  ctx.setActiveProgram('snake')
  ctx.persistProgramState('snake')
  ctx.persistUiState()
}

// Выход кликом по панели вкладок: игра ставится на паузу.
function leave(programState: SnakeState, ctx: AppContext): void {
  programState.running = false
  programState.lastStepAt = 0
  ctx.persistProgramState('snake')
}

function serializeState(programState: SnakeState): unknown {
  return {
    cols: programState.cols,
    rows: programState.rows,
    snake: programState.snake.map((segment) => ({ x: segment.x, y: segment.y })),
    direction: programState.direction,
    pendingDirection: programState.pendingDirection,
    food: programState.food ? { x: programState.food.x, y: programState.food.y } : null,
    score: programState.score,
    bestScore: programState.bestScore,
    running: programState.running,
    gameOver: programState.gameOver,
    won: programState.won,
  }
}

function isPoint(value: unknown): value is Point {
  if (typeof value !== 'object' || value === null) return false
  const point = value as Record<string, unknown>
  return typeof point.x === 'number' && typeof point.y === 'number'
}

function restoreState(savedState: unknown): SnakeState {
  const state = createSnakeState()
  if (typeof savedState !== 'object' || savedState === null) {
    return state
  }
  const saved = savedState as Record<string, unknown>

  state.cols = normalizeInt(saved.cols, 0)
  state.rows = normalizeInt(saved.rows, 0)
  state.snake = Array.isArray(saved.snake)
    ? saved.snake.filter(isPoint).map((segment) => ({
        x: Math.floor(segment.x),
        y: Math.floor(segment.y),
      }))
    : []
  state.direction = isDirection(saved.direction) ? saved.direction : 'right'
  state.pendingDirection = isDirection(saved.pendingDirection)
    ? saved.pendingDirection
    : state.direction
  state.food = isPoint(saved.food)
    ? { x: Math.floor(saved.food.x), y: Math.floor(saved.food.y) }
    : null
  state.score = normalizeInt(saved.score, 0)
  state.bestScore = normalizeInt(saved.bestScore, 0)
  state.running = Boolean(saved.running)
  state.gameOver = Boolean(saved.gameOver)
  state.won = Boolean(saved.won)
  return state
}

function render(programState: SnakeState, ctx: AppContext): ProgramOutput {
  ensureBoard(programState, ctx)
  const lines: string[] = []
  const compact = ctx.compact
  const banner = compact ? [] : BANNERS.snake
  const boardWidth = programState.cols + 2
  const footerLines = compact
    ? buildHintText([
        [
          `Score: ${String(programState.score).padStart(3)}  Record: ${String(programState.bestScore).padStart(3)}`,
        ],
        ['ARROWS/WASD - Move', 'ENTER/R - Restart'],
        ['ESC - Exit'],
      ])
    : buildHintTable(
        [
          [`Score:  ${String(programState.score).padStart(3)}`, 'ARROWS/WASD - Move'],
          [`Record: ${String(programState.bestScore).padStart(3)}`, 'ENTER/R - Restart'],
          ['', 'ESC - Exit'],
        ],
        { width: boardWidth },
      )
  const statusLine = getStatusLine(programState)
  const blockWidth = Math.max(
    boardWidth,
    ...banner.map((line) => line.length),
    ...footerLines.map((line) => line.length),
  )
  // баннер + пустая строка (если баннер есть) + поле с рамкой + пустая строка + подсказки
  const headerRows = banner.length ? banner.length + 1 : 0
  const blockHeight = headerRows + (programState.rows + 2) + 1 + footerLines.length
  const topInset = Math.max(
    compact ? 0 : UI_INSET_TOP,
    Math.floor((ctx.viewportRows - blockHeight) / 2),
  )
  const leftInset = Math.max(UI_INSET_LEFT, Math.floor((ctx.viewportCols - blockWidth) / 2))
  const leftPadding = ' '.repeat(leftInset)
  const boardPadding = `${leftPadding}${' '.repeat(Math.floor((blockWidth - boardWidth) / 2))}`
  const occupied = new Map<string, number>(
    programState.snake.map((segment, index) => [
      `${String(segment.x)}:${String(segment.y)}`,
      index,
    ]),
  )
  const border = fieldBorder(programState.cols)
  const marks: Mark[] = []

  for (let index = 0; index < topInset; index += 1) {
    lines.push('')
  }

  if (banner.length) {
    banner.forEach((line) => {
      lines.push(`${leftPadding}${centerText(line, blockWidth)}`)
    })
    lines.push('')
  }

  // GAME OVER / WIN - в центре поля, инверсией, чтобы отличаться от фона.
  const message = statusLine ? ` ${statusLine} ` : ''
  const messageRow = Math.floor(programState.rows / 2)
  const messageStart = Math.floor((programState.cols - message.length) / 2)

  lines.push(`${boardPadding}${border.top}`)
  for (let row = 0; row < programState.rows; row += 1) {
    let line = `${boardPadding}${border.side}`
    for (let col = 0; col < programState.cols; col += 1) {
      if (message && row === messageRow && col === messageStart) {
        line += message
        col += message.length - 1
        continue
      }
      const key = `${String(col)}:${String(row)}`
      if (programState.food && programState.food.x === col && programState.food.y === row) {
        line += 'o'
      } else if (occupied.has(key)) {
        line += occupied.get(key) === 0 ? '@' : '#'
      } else {
        line += ' '
      }
    }
    const rowIndex = lines.length
    lines.push(`${line}${border.side}`)
    if (message && row === messageRow) {
      const from = boardPadding.length + 1 + messageStart
      marks.push({ row: rowIndex, from, to: from + message.length, cls: 'hl' })
    }
  }
  lines.push(`${boardPadding}${border.bottom}`)
  lines.push('')
  footerLines.forEach((line) => {
    lines.push(`${leftPadding}${centerText(line, blockWidth)}`)
  })

  return { kind: 'grid', rows: buildRows(lines, marks) }
}

function tick(programState: SnakeState, ctx: AppContext, timestamp: number): void {
  ensureBoard(programState, ctx)
  if (!programState.running || programState.gameOver) {
    return
  }

  if (!programState.lastStepAt) {
    programState.lastStepAt = timestamp
  }
  if (timestamp - programState.lastStepAt < getStepInterval(programState, ctx)) {
    return
  }

  stepSnake(programState)
  programState.lastStepAt = timestamp
  ctx.persistProgramState('snake')
}

// Символ вдвое выше своей ширины, поэтому шаг по вертикали занимает
// в charHeight/charWidth раз больше времени - визуальная скорость не меняется.
function getStepInterval(state: SnakeState, ctx: AppContext): number {
  const vertical = state.direction === 'up' || state.direction === 'down'
  if (!vertical) {
    return state.stepIntervalMs
  }
  const aspect = ctx.charAspect > 0 ? ctx.charAspect : 0.5
  return state.stepIntervalMs / Math.min(1, Math.max(0.25, aspect))
}

function onKeyDown(programState: SnakeState, ctx: AppContext, event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    exitToMenu(programState, ctx)
    return
  }

  const nextDirection = mapKeyToDirection(event.key)
  if (nextDirection) {
    event.preventDefault()
    if (programState.gameOver || programState.won) {
      return
    }
    if (canTurn(programState, nextDirection)) {
      programState.pendingDirection = nextDirection
      if (!programState.running) {
        programState.running = true
        programState.lastStepAt = performance.now()
      }
      ctx.persistProgramState('snake')
    }
    return
  }

  if (event.key === 'Enter') {
    event.preventDefault()
    resetRound(programState)
    programState.running = true
    programState.lastStepAt = performance.now()
    ctx.persistProgramState('snake')
    return
  }

  if (event.key === 'r' || event.key === 'R' || event.key === 'к' || event.key === 'К') {
    event.preventDefault()
    resetRound(programState)
    programState.running = true
    programState.lastStepAt = performance.now()
    ctx.persistProgramState('snake')
  }
}

function ensureBoard(state: SnakeState, ctx: AppContext): void {
  const metrics = getSnakeMetrics(ctx)
  if (state.cols === metrics.cols && state.rows === metrics.rows) {
    return
  }

  state.cols = metrics.cols
  state.rows = metrics.rows
  resetRound(state)
}

function getSnakeMetrics(ctx: AppContext): { cols: number; rows: number } {
  if (ctx.compact) {
    return {
      cols: Math.max(24, Math.min(42, ctx.viewportCols - 4)),
      rows: Math.max(6, Math.min(18, ctx.viewportRows - 7)),
    }
  }
  return {
    // Не уже таблицы подсказок: её ширина равна ширине поля.
    cols: Math.max(37, Math.min(42, ctx.viewportCols - 16)),
    rows: Math.max(10, Math.min(18, ctx.viewportRows - 14)),
  }
}

function resetRound(state: SnakeState): void {
  const centerX = Math.floor(state.cols / 2)
  const centerY = Math.floor(state.rows / 2)
  state.snake = [
    { x: centerX, y: centerY },
    { x: centerX - 1, y: centerY },
    { x: centerX - 2, y: centerY },
  ]
  state.direction = 'right'
  state.pendingDirection = 'right'
  state.score = 0
  state.running = false
  state.gameOver = false
  state.won = false
  state.lastStepAt = 0
  state.food = spawnFood(state)
}

function stepSnake(state: SnakeState): void {
  const direction = canTurn(state, state.pendingDirection)
    ? state.pendingDirection
    : state.direction
  state.direction = direction
  const vector = DIRECTION_VECTORS[direction]
  const head = state.snake[0]
  if (!head) return
  const nextHead = {
    x: head.x + vector.x,
    y: head.y + vector.y,
  }

  const grows = Boolean(state.food && nextHead.x === state.food.x && nextHead.y === state.food.y)
  const bodyToCheck = grows ? state.snake : state.snake.slice(0, -1)
  const hitsWall =
    nextHead.x < 0 || nextHead.y < 0 || nextHead.x >= state.cols || nextHead.y >= state.rows
  const hitsBody = bodyToCheck.some(
    (segment) => segment.x === nextHead.x && segment.y === nextHead.y,
  )

  if (hitsWall || hitsBody) {
    state.running = false
    state.gameOver = true
    state.won = false
    state.bestScore = Math.max(state.bestScore, state.score)
    return
  }

  state.snake.unshift(nextHead)
  if (grows) {
    state.score += 1
    state.bestScore = Math.max(state.bestScore, state.score)
    state.food = spawnFood(state)
    return
  }

  state.snake.pop()
}

function spawnFood(state: SnakeState): Point | null {
  const occupied = new Set(
    state.snake.map((segment) => `${String(segment.x)}:${String(segment.y)}`),
  )
  const available: Point[] = []
  for (let row = 0; row < state.rows; row += 1) {
    for (let col = 0; col < state.cols; col += 1) {
      const key = `${String(col)}:${String(row)}`
      if (!occupied.has(key)) {
        available.push({ x: col, y: row })
      }
    }
  }

  if (!available.length) {
    state.running = false
    state.gameOver = false
    state.won = true
    return null
  }

  return available[Math.floor(Math.random() * available.length)] ?? null
}

function getStatusLine(state: SnakeState): string {
  if (state.won) {
    return 'WIN'
  }
  if (state.gameOver) {
    return 'GAME OVER'
  }
  return ''
}

function exitToMenu(programState: SnakeState, ctx: AppContext): void {
  programState.running = false
  programState.lastStepAt = 0
  ctx.persistProgramState('snake')
  ctx.returnToMenu()
}

function mapKeyToDirection(key: string): Direction | null {
  switch (key) {
    case 'ArrowUp':
    case 'w':
    case 'W':
    case 'ц':
    case 'Ц':
      return 'up'
    case 'ArrowDown':
    case 's':
    case 'S':
    case 'ы':
    case 'Ы':
      return 'down'
    case 'ArrowLeft':
    case 'a':
    case 'A':
    case 'ф':
    case 'Ф':
      return 'left'
    case 'ArrowRight':
    case 'd':
    case 'D':
    case 'в':
    case 'В':
      return 'right'
    default:
      return null
  }
}

function canTurn(state: SnakeState, nextDirection: Direction): boolean {
  return nextDirection !== OPPOSITE_DIRECTIONS[state.direction] || state.snake.length <= 1
}

function normalizeInt(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.floor(value))
    : fallback
}

function isDirection(value: unknown): value is Direction {
  return value === 'up' || value === 'down' || value === 'left' || value === 'right'
}
