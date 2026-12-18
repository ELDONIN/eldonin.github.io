/** Чистая математика плавного скролла списка артов (ASCII Collection). */

/** Делитель пиксельной дельты колеса: при клетке 16px щелчок 100px ≈ 3 строки. */
const WHEEL_PIXEL_FACTOR = 2
/** Максимум строк за одно событие колеса: быстрый щелчок не перепрыгивает список. */
const MAX_WHEEL_ROWS = 12
/** Постоянная времени сглаживания колеса и клавиш, с. */
export const SCROLL_TAU = 0.085
/** Постоянная времени скольжения после свайпа, с: дольше и мягче. */
export const FLING_TAU = 0.26
/** Порог остановки сглаживания, строки. */
const SNAP_ROWS = 0.05
/** Предел скорости скольжения после свайпа, строк/с. */
const MAX_FLING_ROWS_PER_SECOND = 64

export function clampScroll(value: number, maxScroll: number): number {
  const max = Number.isFinite(maxScroll) ? Math.max(0, maxScroll) : 0
  if (!Number.isFinite(value)) return 0
  return Math.min(max, Math.max(0, value))
}

/** Дельта колеса в строках терминала; вниз — положительный скролл. */
export function wheelScrollRows(
  deltaY: number,
  deltaMode: number,
  charHeight: number,
  pageRows: number,
): number {
  if (!Number.isFinite(deltaY) || deltaY === 0) return 0
  const height = Number.isFinite(charHeight) && charHeight > 0 ? charHeight : 16
  let rows: number
  if (deltaMode === 1) {
    rows = deltaY
  } else if (deltaMode === 2) {
    rows = deltaY * Math.max(1, Number.isFinite(pageRows) ? pageRows : 1)
  } else {
    rows = deltaY / (height * WHEEL_PIXEL_FACTOR)
  }
  if (!Number.isFinite(rows)) return 0
  return Math.max(-MAX_WHEEL_ROWS, Math.min(MAX_WHEEL_ROWS, rows))
}

/** Один кадр экспоненциального сглаживания; результат не зависит от частоты кадров. */
export function approachScroll(
  current: number,
  target: number,
  dtSeconds: number,
  tau: number = SCROLL_TAU,
): { value: number; done: boolean } {
  if (!Number.isFinite(current) || !Number.isFinite(target)) {
    return { value: Number.isFinite(target) ? target : 0, done: true }
  }
  const diff = target - current
  if (Math.abs(diff) <= SNAP_ROWS) return { value: target, done: true }
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0 || !Number.isFinite(tau) || tau <= 0) {
    return { value: current, done: false }
  }
  const value = current + diff * (1 - Math.exp(-dtSeconds / tau))
  if (Math.abs(target - value) <= SNAP_ROWS) return { value: target, done: true }
  return { value, done: false }
}

/** Куда уедет список после отпускания пальца: скорость затухает с постоянной tau. */
export function flingTarget(
  current: number,
  velocity: number,
  maxScroll: number,
  tau: number = FLING_TAU,
): number {
  if (!Number.isFinite(velocity)) return clampScroll(current, maxScroll)
  const speed = Math.max(-MAX_FLING_ROWS_PER_SECOND, Math.min(MAX_FLING_ROWS_PER_SECOND, velocity))
  return clampScroll(current + speed * tau, maxScroll)
}

/** Сглаженная оценка скорости свайпа, строк/с; положительная — вниз по списку. */
export function sampleVelocity(
  previous: number,
  deltaRows: number,
  dtSeconds: number,
  alpha = 0.35,
): number {
  if (!Number.isFinite(deltaRows) || !Number.isFinite(dtSeconds) || dtSeconds <= 0) return previous
  const instant = deltaRows / dtSeconds
  if (!Number.isFinite(instant)) return previous
  return previous + (instant - previous) * alpha
}
