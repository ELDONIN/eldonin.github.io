export interface PinchPoint {
  x: number
  y: number
}

/** Расстояние между пальцами; минимум 1, чтобы не делить на ноль. */
export function pinchDistance(a: PinchPoint, b: PinchPoint): number {
  return Math.max(1, Math.hypot(b.x - a.x, b.y - a.y))
}

/** Середина между пальцами — по ней считается панорама жестом. */
export function pinchMidpoint(a: PinchPoint, b: PinchPoint): PinchPoint {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

/** Масштаб при pinch: отношение текущего расстояния к начальному, с клампом. */
export function pinchZoom(
  startZoom: number,
  startDistance: number,
  currentDistance: number,
  min: number,
  max: number,
): number {
  if (startDistance <= 0) return Math.min(Math.max(startZoom, min), max)
  return Math.min(Math.max(startZoom * (currentDistance / startDistance), min), max)
}
