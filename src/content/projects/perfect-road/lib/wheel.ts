/**
 * Геометрия колеса: радиус-функция ρ(θ) вокруг оси.
 *
 * Дорога полностью определяется этой функцией (см. `road.ts`), поэтому форма
 * колеса — единственный вход калькулятора. Модуль чистый: ни DOM, ни React.
 */

export const TAU = Math.PI * 2
export const NOMINAL_RADIUS = 1

export const MIN_SIDES = 3
export const MAX_SIDES = 12
export const MIN_EXPONENT = 2
export const MAX_EXPONENT = 8
export const MIN_RATIO = 0.4
export const MAX_RATIO = 1

/** Кастомная форма: спицы в равноотстоящих направлениях. */
export const CUSTOM_SPOKES = 8
export const MIN_SPOKE = 0.25
export const MAX_SPOKE = 1.6

export interface Point {
  readonly x: number
  readonly y: number
}

/** Правильный N-угольник (острые углы, `radius` — описанная окружность). */
export interface PolygonShape {
  readonly kind: 'polygon'
  readonly sides: number
  readonly radius: number
}

/** Суперэллипс |x/a|^p + |y/b|^p = 1: p = 2 — эллипс, p → ∞ — прямоугольник. */
export interface SuperellipseShape {
  readonly kind: 'superellipse'
  /** Показатель степени p ≥ 2. */
  readonly exponent: number
  /** Отношение полуосей b/a ∈ (0, 1]. */
  readonly ratio: number
  /** Большая полуось a. */
  readonly radius: number
}

/** Форма, нарисованная вручную: радиусы в равноотстоящих направлениях. */
export interface CustomShape {
  readonly kind: 'custom'
  readonly spokes: readonly number[]
}

export type WheelShape = PolygonShape | SuperellipseShape | CustomShape

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export function polygonShape(sides: number, radius: number = NOMINAL_RADIUS): PolygonShape {
  return { kind: 'polygon', sides: Math.round(clamp(sides, MIN_SIDES, MAX_SIDES)), radius }
}

export function superellipseShape(
  exponent: number,
  ratio: number,
  radius: number = NOMINAL_RADIUS,
): SuperellipseShape {
  return {
    kind: 'superellipse',
    exponent: clamp(exponent, MIN_EXPONENT, MAX_EXPONENT),
    ratio: clamp(ratio, MIN_RATIO, MAX_RATIO),
    radius,
  }
}

/** Кастомная форма из спиц: лишние отбрасываются, значения зажимаются. */
export function customShape(spokes: readonly number[], count: number = CUSTOM_SPOKES): CustomShape {
  const result: number[] = []
  for (let index = 0; index < count; index += 1) {
    result.push(clamp(spokes[index] ?? NOMINAL_RADIUS, MIN_SPOKE, MAX_SPOKE))
  }
  return { kind: 'custom', spokes: result }
}

/** Копия кастомной формы с изменённой спицей — для редактора. */
export function withSpoke(shape: CustomShape, index: number, value: number): CustomShape {
  return {
    kind: 'custom',
    spokes: shape.spokes.map((spoke, position) =>
      position === index ? clamp(value, MIN_SPOKE, MAX_SPOKE) : spoke,
    ),
  }
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t
  const t3 = t2 * t
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  )
}

/** ρ(θ) кастомной формы: периодический Catmull-Rom по спицам с зажимом. */
function customRadius(spokes: readonly number[], angle: number): number {
  const count = spokes.length
  if (count === 0) return NOMINAL_RADIUS

  const turns = angle / TAU
  const scaled = (turns - Math.floor(turns)) * count
  const index = Math.floor(scaled)
  const t = scaled - index

  const read = (offset: number): number =>
    spokes[(((index + offset) % count) + count) % count] ?? NOMINAL_RADIUS

  return clamp(catmullRom(read(-1), read(0), read(1), read(2), t), MIN_SPOKE, MAX_SPOKE)
}

/** Угол внутри сектора одной стороны: [-step/2, step/2). */
function wrapToSide(angle: number, step: number): number {
  return ((((angle + step / 2) % step) + step) % step) - step / 2
}

/** Расстояние от оси до обода в направлении `angle`. */
export function radialDistance(shape: WheelShape, angle: number): number {
  if (shape.kind === 'polygon') {
    const apothem = shape.radius * Math.cos(Math.PI / shape.sides)
    return apothem / Math.cos(wrapToSide(angle, TAU / shape.sides))
  }

  if (shape.kind === 'custom') return customRadius(shape.spokes, angle)

  const major = shape.radius
  const minor = shape.radius * shape.ratio
  const x = Math.abs(Math.cos(angle) / major)
  const y = Math.abs(Math.sin(angle) / minor)
  return (x ** shape.exponent + y ** shape.exponent) ** (-1 / shape.exponent)
}

/** Контур колеса в системе колеса: ось в начале координат. */
export function outline(shape: WheelShape, samples = 512): Point[] {
  const points: Point[] = []
  for (let index = 0; index < samples; index += 1) {
    const angle = (index / samples) * TAU
    const radius = radialDistance(shape, angle)
    points.push({ x: radius * Math.cos(angle), y: radius * Math.sin(angle) })
  }
  return points
}

/**
 * Длина обода. Для многоугольника считается точно (N · сторона),
 * для суперэллипса — численно по ломаной контура.
 */
export function perimeter(shape: WheelShape, samples = 4096): number {
  if (shape.kind === 'polygon') {
    return shape.sides * 2 * shape.radius * Math.sin(Math.PI / shape.sides)
  }

  const points = outline(shape, samples)
  let total = 0
  let previous = points.at(-1)
  for (const point of points) {
    if (previous) total += Math.hypot(point.x - previous.x, point.y - previous.y)
    previous = point
  }
  return total
}

/** Наибольшее расстояние от оси до обода. */
export function maxRadius(shape: WheelShape, samples = 1024): number {
  let max = 0
  for (let index = 0; index < samples; index += 1) {
    max = Math.max(max, radialDistance(shape, (index / samples) * TAU))
  }
  return max
}

/** Полуширина колеса — по ней строится `viewBox` сцены. */
export function horizontalReach(shape: WheelShape, samples = 1024): number {
  let max = 0
  for (let index = 0; index < samples; index += 1) {
    const angle = (index / samples) * TAU
    max = Math.max(max, radialDistance(shape, angle) * Math.abs(Math.cos(angle)))
  }
  return max
}
