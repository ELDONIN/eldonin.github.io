/**
 * Геометрия редактора формы.
 *
 * Точки спиц живут в математической системе колеса (y вверх), но превью
 * рисуется в группе `scale(1, -1)`: на экране точка со спицей `r` под углом θ
 * видна в `(r·cosθ, −r·sinθ)`. Указатель приходит в этой же экранной системе,
 * поэтому попарное сравнение идёт со знаком минус у `y` — иначе находится
 * зеркальная точка с противоположной стороны колеса.
 */

import { TAU, type Point } from './wheel'

/** Экранная позиция точки спицы в координатах превью. */
export function spokeDisplayPoint(spokes: readonly number[], index: number): Point {
  const radius = spokes[index] ?? 0
  const angle = (index / Math.max(spokes.length, 1)) * TAU
  return { x: radius * Math.cos(angle), y: -radius * Math.sin(angle) }
}

/**
 * Индекс ближайшей спицы в пределах `grabRadius` (или `null`).
 * `pointer` — в экранных координатах превью: тех же, что у `spokeDisplayPoint`.
 */
export function nearestSpokeIndex(
  spokes: readonly number[],
  pointer: Point,
  grabRadius: number,
): number | null {
  const count = spokes.length
  if (count === 0) return null

  const step = TAU / count
  let nearest: number | null = null
  let best = grabRadius

  for (let index = 0; index < count; index += 1) {
    const angle = index * step
    const radius = spokes[index] ?? 0
    const dx = pointer.x - radius * Math.cos(angle)
    // Экранная y точки зеркальна математической — отсюда «+».
    const dy = pointer.y + radius * Math.sin(angle)
    const distance = Math.hypot(dx, dy)
    if (distance < best) {
      best = distance
      nearest = index
    }
  }

  return nearest
}
