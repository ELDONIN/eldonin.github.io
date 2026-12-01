'use client'

/**
 * Тап по половинам элемента — жест «предыдущий/следующий» для проектов-галерей.
 * Помощник не вызывает preventDefault/stopPropagation, поэтому drag и другие
 * жесты продолжают работать: тап отличается от них порогами перемещения и времени.
 */

export const DEFAULT_TAP_MAX_DISTANCE_PX = 10
export const DEFAULT_TAP_MAX_DURATION_MS = 600

export type TapSide = -1 | 1

export interface TapPoint {
  x: number
  y: number
  time: number
}

export interface TapGestureOptions {
  maxDistancePx?: number
  maxDurationMs?: number
}

export function isTapGesture(
  start: TapPoint,
  end: TapPoint,
  options: TapGestureOptions = {},
): boolean {
  const maxDistance = options.maxDistancePx ?? DEFAULT_TAP_MAX_DISTANCE_PX
  const maxDuration = options.maxDurationMs ?? DEFAULT_TAP_MAX_DURATION_MS
  const distance = Math.hypot(end.x - start.x, end.y - start.y)
  return distance <= maxDistance && end.time - start.time <= maxDuration
}

/** Сторона элемента: -1 — левая половина, 1 — правая. */
export function tapSide(clientX: number, rect: { left: number; width: number }): TapSide {
  return clientX >= rect.left + rect.width / 2 ? 1 : -1
}

export interface TapSidesOptions extends TapGestureOptions {
  onPrev(): void
  onNext(): void
}

/**
 * Слушает тапы по половинам элемента. Мышь игнорируется, второй палец отменяет
 * жест. Возвращённая функция снимает слушатели.
 */
export function attachTapSides(element: HTMLElement, options: TapSidesOptions): () => void {
  const activePointers = new Set<number>()
  let start: (TapPoint & { pointerId: number }) | null = null

  const onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse') {
      start = null
      return
    }
    activePointers.add(event.pointerId)
    start =
      activePointers.size === 1
        ? {
            x: event.clientX,
            y: event.clientY,
            time: performance.now(),
            pointerId: event.pointerId,
          }
        : null
  }

  const onPointerUp = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse') return
    activePointers.delete(event.pointerId)
    const gestureStart = start
    start = null
    if (gestureStart === null || gestureStart.pointerId !== event.pointerId) return
    const end = { x: event.clientX, y: event.clientY, time: performance.now() }
    if (!isTapGesture(gestureStart, end, options)) return
    if (tapSide(event.clientX, element.getBoundingClientRect()) === 1) options.onNext()
    else options.onPrev()
  }

  const onPointerCancel = (event: PointerEvent): void => {
    activePointers.delete(event.pointerId)
    start = null
  }

  const onPointerLeave = (event: PointerEvent): void => {
    activePointers.delete(event.pointerId)
    start = null
  }

  element.addEventListener('pointerdown', onPointerDown)
  element.addEventListener('pointerup', onPointerUp)
  element.addEventListener('pointercancel', onPointerCancel)
  element.addEventListener('pointerleave', onPointerLeave)
  return () => {
    element.removeEventListener('pointerdown', onPointerDown)
    element.removeEventListener('pointerup', onPointerUp)
    element.removeEventListener('pointercancel', onPointerCancel)
    element.removeEventListener('pointerleave', onPointerLeave)
  }
}
