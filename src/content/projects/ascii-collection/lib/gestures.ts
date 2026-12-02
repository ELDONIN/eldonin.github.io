/** Чистые вычисления для свайпов в ASCII Collection. */

/** Сколько строк прокрутить при вертикальном смещении указателя. */
export function scrollRowsForDrag(deltaY: number, charHeight: number): number {
  if (!Number.isFinite(deltaY) || !Number.isFinite(charHeight) || charHeight <= 0) {
    return 0
  }
  const rows = Math.trunc(-deltaY / charHeight)
  return rows === 0 ? 0 : rows
}

/** Направление горизонтального свайпа: -1 — влево, 1 — вправо, 0 — не свайп. */
export function horizontalSwipeDirection(
  deltaX: number,
  deltaY: number,
  threshold = 40,
): -1 | 0 | 1 {
  if (!Number.isFinite(deltaX) || !Number.isFinite(deltaY)) {
    return 0
  }
  if (Math.abs(deltaX) < threshold || Math.abs(deltaX) <= Math.abs(deltaY) * 1.2) {
    return 0
  }
  return deltaX < 0 ? -1 : 1
}
