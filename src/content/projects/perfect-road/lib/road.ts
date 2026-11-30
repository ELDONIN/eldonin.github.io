/**
 * Дорога для заданного колеса.
 *
 * Теория (проверяется в `geometry.test.ts`):
 *
 * 1. Качение без проскальзывания при горизонтальном движении оси требует,
 *    чтобы точка контакта всегда была ровно под осью: `ẋ = ω·q_y`, `q_x = 0`.
 * 2. Поэтому h(ψ) = ρ(θ↓(ψ)), где θ↓ — направление «вниз» в системе колеса,
 *    а ψ — угол качения (колесо поворачивается на −ψ).
 * 3. Поверхность дороги: x(ψ) = ∫₀^ψ h dψ, y(ψ) = H − h(ψ), H = max h.
 *
 * Следствия: круг даёт прямую, квадрат — инвертированную катеноиду
 * y = H − (a/2)·cosh(2x/a), перепад N-угольника равен R(1 − cos(π/N)),
 * а максимальный уклон — tan(π/N).
 */

import {
  TAU,
  horizontalReach,
  maxRadius,
  outline,
  perimeter,
  radialDistance,
  type Point,
  type WheelShape,
} from './wheel'

export const ROAD_SAMPLES = 720
export const CLEARANCE_PHASE_SAMPLES = 360
export const CLEARANCE_RIM_SAMPLES = 120
/** Допуск «дорога валидна» в единицах номинального радиуса колеса. */
export const CLEARANCE_TOLERANCE = -2e-3

export interface RoadMetrics {
  /** Длина обода: столько дороги колесо проходит за оборот. */
  readonly wheelPerimeter: number
  /** Высота оси над самой низкой точкой дороги. */
  readonly axleHeight: number
  /** Горизонтальный сдвиг оси за один оборот. */
  readonly periodX: number
  /** Перепад высот дороги (глубина волны). */
  readonly amplitude: number
  /** Максимальный |dy/dx|. */
  readonly maxSlope: number
  /** Длина одной волны по x. */
  readonly waveLength: number
  /** Волн на оборот; 0 — дорога прямая. */
  readonly waves: number
  /** Минимальный зазор «колесо − дорога»; отрицательный — колесо прорезает дорогу. */
  readonly clearance: number
  readonly rideable: boolean
}

export interface RoadProfile {
  readonly shape: WheelShape
  /** Точки поверхности: x растёт от 0 до `periodX`, y = H − h ≥ 0. */
  readonly points: readonly Point[]
  readonly axleHeight: number
  readonly periodX: number
  /** Контур колеса в системе колеса. */
  readonly rim: readonly Point[]
  readonly rimHeight: number
  readonly rimReach: number
  readonly metrics: RoadMetrics
}

/** Состояние качения: сдвиг оси и радиус колеса «вниз». */
export interface RollingState {
  readonly advance: number
  readonly contactHeight: number
}

export interface RoadOptions {
  readonly samples?: number
  readonly clearancePhaseSamples?: number
  readonly clearanceRimSamples?: number
}

/** Направление «вниз» в системе колеса при угле качения ψ. */
function downAngle(phase: number): number {
  return Math.atan2(-Math.cos(phase), Math.sin(phase))
}

/** Сдвиг оси и высота поверхности в точке, где сейчас стоит ось. */
function stateAtSamples(
  points: readonly Point[],
  phase: number,
): { advance: number; roadY: number } {
  const samples = points.length - 1
  if (samples <= 0) return { advance: 0, roadY: 0 }

  const normalized = ((phase % TAU) + TAU) % TAU
  const position = (normalized / TAU) * samples
  const index = Math.min(Math.floor(position), samples - 1)
  const start = points[index]
  const end = points[index + 1]
  if (!start || !end) return { advance: 0, roadY: 0 }

  const t = position - index
  return {
    advance: start.x + (end.x - start.x) * t,
    roadY: start.y + (end.y - start.y) * t,
  }
}

/** Высота дороги в точке x с учётом периодичности. */
function roadYAtPoints(points: readonly Point[], periodX: number, x: number): number {
  const first = points[0]
  const last = points.at(-1)
  if (!first || !last || periodX <= 0) return 0

  const offset = (((x - first.x) % periodX) + periodX) % periodX
  const target = first.x + offset

  let low = 0
  let high = points.length - 1
  while (high - low > 1) {
    const middle = (low + high) >> 1
    const point = points[middle]
    if (!point) break
    if (point.x <= target) low = middle
    else high = middle
  }

  const start = points[low]
  const end = points[low + 1]
  if (!start || !end) return start?.y ?? 0

  const span = end.x - start.x
  if (span <= 0) return end.y
  return start.y + ((target - start.x) / span) * (end.y - start.y)
}

/** Минимальный зазор между колесом и дорогой при качении. */
function clearanceOf(
  shape: WheelShape,
  points: readonly Point[],
  axleHeight: number,
  periodX: number,
  phaseSamples: number,
  rimSamples: number,
): number {
  const rim = outline(shape, rimSamples)
  const step = TAU / phaseSamples
  let min = Number.POSITIVE_INFINITY

  for (let index = 0; index < phaseSamples; index += 1) {
    const phase = index * step
    const { advance } = stateAtSamples(points, phase)
    const cos = Math.cos(phase)
    const sin = Math.sin(phase)

    for (const point of rim) {
      // Мировая точка обода: ось + поворот колеса на −ψ (качение вперёд).
      const x = advance + point.x * cos + point.y * sin
      const y = axleHeight - point.x * sin + point.y * cos
      min = Math.min(min, y - roadYAtPoints(points, periodX, x))
    }
  }

  return min
}

/** Волны на оборот: число локальных максимумов h(ψ) на замкнутом цикле. */
function countWaves(heights: readonly number[], amplitude: number): number {
  if (amplitude < 1e-9) return 0

  const count = heights.length - 1
  let waves = 0
  for (let index = 0; index < count; index += 1) {
    const previous = heights[(index - 1 + count) % count] ?? 0
    const current = heights[index] ?? 0
    const next = heights[(index + 1) % count] ?? 0
    if (current >= previous && current > next) waves += 1
  }
  return waves
}

function maxSlopeOf(points: readonly Point[]): number {
  let maxSlope = 0
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1]
    const current = points[index]
    if (!previous || !current) continue
    const dx = current.x - previous.x
    if (dx > 0) maxSlope = Math.max(maxSlope, Math.abs(current.y - previous.y) / dx)
  }
  return maxSlope
}

/**
 * Максимальный уклон |dy/dx|. У многоугольника дорога имеет каспы, и наклон
 * у каспа равен tan(π/N) как предел — считаем точно, чтобы не зависеть от сетки.
 */
function maxSlope(shape: WheelShape, points: readonly Point[]): number {
  if (shape.kind === 'polygon') return Math.tan(Math.PI / shape.sides)
  return maxSlopeOf(points)
}

export function buildRoad(shape: WheelShape, options: RoadOptions = {}): RoadProfile {
  const samples = Math.max(8, Math.round(options.samples ?? ROAD_SAMPLES))
  const step = TAU / samples

  const heights: number[] = []
  for (let index = 0; index <= samples; index += 1) {
    heights.push(radialDistance(shape, downAngle(index * step)))
  }

  const axleHeight = Math.max(...heights)

  const points: Point[] = []
  let advance = 0
  for (let index = 0; index <= samples; index += 1) {
    const height = heights[index] ?? axleHeight
    points.push({ x: advance, y: axleHeight - height })
    const next = heights[index + 1] ?? height
    advance += (height + next) * 0.5 * step
  }

  const periodX = points.at(-1)?.x ?? 0
  const amplitude = axleHeight - Math.min(...heights)
  const waves = countWaves(heights, amplitude)

  const clearance = clearanceOf(
    shape,
    points,
    axleHeight,
    periodX,
    Math.max(8, Math.round(options.clearancePhaseSamples ?? CLEARANCE_PHASE_SAMPLES)),
    Math.max(8, Math.round(options.clearanceRimSamples ?? CLEARANCE_RIM_SAMPLES)),
  )

  const metrics: RoadMetrics = {
    wheelPerimeter: perimeter(shape),
    axleHeight,
    periodX,
    amplitude,
    maxSlope: maxSlope(shape, points),
    waveLength: waves > 0 ? periodX / waves : periodX,
    waves,
    clearance,
    rideable: clearance >= CLEARANCE_TOLERANCE,
  }

  return {
    shape,
    points,
    axleHeight,
    periodX,
    rim: outline(shape),
    rimHeight: maxRadius(shape),
    rimReach: horizontalReach(shape),
    metrics,
  }
}

/** Состояние колеса в фазе ψ (радианы). */
export function stateAt(profile: RoadProfile, phase: number): RollingState {
  const state = stateAtSamples(profile.points, phase)
  return { advance: state.advance, contactHeight: profile.axleHeight - state.roadY }
}

/** Высота дороги в точке x (с переносом на период). */
export function roadYAt(profile: RoadProfile, x: number): number {
  return roadYAtPoints(profile.points, profile.periodX, x)
}
