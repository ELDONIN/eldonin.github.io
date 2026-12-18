/** Общие типы ASCII-коллекции (docs/PROJECTS.md). */

import type { CSSProperties } from 'react'

/** Доступные пиксельные курсоры проекта. */
export type CursorKind = 'default' | 'pointer' | 'grab'

export interface Mark {
  row: number
  from: number
  to: number
  cls?: string
  style?: CSSProperties
}

export interface Hit<Action = unknown> {
  row: number
  from: number
  to: number
  action: Action
}

export interface ViewBlock<Action = unknown> {
  lines: readonly string[]
  marks?: readonly Mark[]
  hits?: readonly Hit<Action>[]
  left?: boolean
}

export interface ComposedView<Action = unknown> {
  lines: string[]
  marks: Mark[]
  hits: Hit<Action>[]
  width: number
}

export interface StorageLike {
  readonly length: number
  key(index: number): string | null
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface TerminalMeasure {
  terminal: HTMLElement
  measureSpan: HTMLElement | null
  contentOffsetCols: number
  contentOffsetRows?: number
}

export interface RectLike {
  left: number
  top: number
  width: number
  height: number
  right: number
  bottom: number
}

export interface PointerEventLike {
  button: number
  clientX: number
  clientY: number
  deltaY?: number
  /** Единицы deltaY у колеса: 0 — пиксели, 1 — строки, 2 — страницы. */
  deltaMode?: number
  pointerId?: number
  pointerType?: string
  currentTarget?: { getBoundingClientRect(): RectLike }
  target?: { getBoundingClientRect(): RectLike }
  preventDefault(): void
}

export interface ConsoleColors {
  text: string
  background: string
}

/** Модель, которую проект получает из загруженного STL (координаты уже нормализованы). */
export interface ImportedMesh {
  fileName: string
  vertices: [number, number, number][]
  normals: [number, number, number][]
  faces: [number, number, number][]
  triangles: number
}

export type MeshImportResult = { ok: true; model: ImportedMesh } | { ok: false; error: string }

export interface HitAction {
  kind: string
  item: number
  [key: string]: unknown
}

export interface PanelView {
  hover: HitAction | null
  kbd: boolean
  maxRows: number
  maxWidth: number
}

export interface PanelApi {
  back: () => void
  kbd: boolean
}

export type PanelResult = ComposedView<HitAction> & { hint?: string[] }

export interface TerminalCell {
  row: number
  col: number
}

/** Панель без привязки к конкретному типу состояния: граница для настроек. */
export interface AnyPanel {
  id: string
  label: string
  createState(): object
  enter(state: object, ctx: AppContext): void
  render(state: object, ctx: AppContext, view: PanelView): PanelResult
  onKeyDown(state: object, ctx: AppContext, event: KeyboardEvent, api: PanelApi): void
  activate(state: object, ctx: AppContext, action: HitAction, api?: PanelApi): void
  onWheel?(state: object, ctx: AppContext, dir: number): void
  wantsText(state: object): boolean
}

export interface SettingsApi {
  close(): void
  renderInline(ctx: AppContext, layout: { maxRows: number; maxWidth: number }): PanelResult
  setOrigin(row: number, col: number): void
  pointerMove(ctx: AppContext, cell: TerminalCell | null): boolean
  pointerDown(ctx: AppContext, cell: TerminalCell | null): boolean
  onWheel(ctx: AppContext, dir: number): void
  wantsText(): boolean
  onKeyDown(ctx: AppContext, event: KeyboardEvent): void
}

export interface Panel<State = Record<string, unknown>> {
  id: string
  label: string
  createState(): State
  enter(state: State, ctx: AppContext): void
  render(state: State, ctx: AppContext, view: PanelView): PanelResult
  onKeyDown(state: State, ctx: AppContext, event: KeyboardEvent, api: PanelApi): void
  activate(state: State, ctx: AppContext, action: HitAction, api?: PanelApi): void
  onWheel?(state: State, ctx: AppContext, dir: number): void
  wantsText(state: State): boolean
}

/** Сегмент строки: обычный текст, подсветка или символ вне VGA-шрифта (1ch). */
export interface Segment {
  text: string
  cls?: string
  cw?: boolean
  style?: CSSProperties
}

export interface Row {
  segments: readonly Segment[]
}

export interface GridScreen {
  kind: 'grid'
  rows: readonly Row[]
  /** Сенсорный жест: none нужен областям, которые сами обрабатывают свайп. */
  touchAction?: 'none' | 'pan-y'
}

export interface TextScreen {
  kind: 'text'
  lines: readonly string[]
}

export interface ArtScreen {
  kind: 'art'
  rows: readonly Row[]
  topRows: number
  leftCols: number
  footer: readonly string[]
  touchAction?: 'none' | 'pan-y'
  /** Видимая зона выхода в меню; координаты в клетках терминала. */
  back?: { label: string; cols: number; rows: number }
}

export type ProgramOutput = GridScreen | TextScreen | ArtScreen

export interface Program<State = object> {
  id: string
  label?: string
  fullscreen?: boolean
  createState(): State
  enter?(state: State, ctx: AppContext, args?: readonly unknown[]): void
  leave?(state: State, ctx: AppContext): void
  render?(state: State, ctx: AppContext): ProgramOutput
  onKeyDown?(state: State, ctx: AppContext, event: KeyboardEvent): void
  onPointerDown?(state: State, ctx: AppContext, event: PointerEventLike): void
  onPointerMove?(state: State, ctx: AppContext, event: PointerEventLike): void
  onPointerUp?(state: State, ctx: AppContext, event: PointerEventLike): void
  onWheel?(state: State, ctx: AppContext, event: PointerEventLike): void
  onDoubleClick?(state: State, ctx: AppContext, event: PointerEventLike): void
  tick?(state: State, ctx: AppContext, timestamp: number, deltaSeconds: number): void
  /** Результат загрузки STL: успех несёт модель, ошибка — текст для экрана программы. */
  importMesh?(state: State, ctx: AppContext, result: MeshImportResult): void
  serializeState?(state: State): unknown
  restoreState?(saved: unknown, legacy: unknown): State
  wantsText?(state: State): boolean
}

/** Контекст приложения, который программы получают при отрисовке и обработке ввода. */
export interface AppContext {
  terminal: HTMLElement
  programs: readonly Program[]
  readonly compact: boolean
  readonly contentOffsetCols: number
  readonly contentOffsetRows: number
  readonly viewportCols: number
  readonly viewportRows: number
  readonly charAspect: number
  readonly measureSpan: HTMLElement | null
  setActiveProgram(id: string | null): void
  openProgram(id: string, args?: readonly unknown[]): void
  leaveProgram(): void
  returnToMenu(): void
  resetData(scope: string): void
  persistProgramState(id: string): void
  persistUiState(): void
  persistConsoleSettings(): void
  getConsoleColors(): ConsoleColors
  applyConsoleColors(text: string, background: string): void
  /** Просит React-хост открыть системный выбор файла для STL. */
  requestStlFile(): void
  /** Курсор терминала: React-хост ставит style, движок не пишет в DOM. */
  setCursor(cursor: CursorKind): void
}
