/** Общая навигация проектов-галерей: клавиши «назад/вперёд» и циклический индекс. */

export type NavigationDirection = -1 | 1

/** Клавиши «следующий»: стрелка вправо, D или русская В (любой регистр). */
export function isNextNavigationKey(key: string): boolean {
  return key === 'ArrowRight' || key === 'd' || key === 'D' || key === 'в' || key === 'В'
}

/** Клавиши «предыдущий»: стрелка влево, A или русская Ф (любой регистр). */
export function isPrevNavigationKey(key: string): boolean {
  return key === 'ArrowLeft' || key === 'a' || key === 'A' || key === 'ф' || key === 'Ф'
}

/** Циклический сдвиг индекса; пустой список не даёт NaN. */
export function wrapIndex(index: number, delta: number, length: number): number {
  if (length <= 0) return 0
  return (((index + delta) % length) + length) % length
}
