export type PetSide = 'top' | 'bottom'

/**
 * Индекс следующего мяуканья. Не повторяет предыдущий звук, если выбор есть.
 * Возвращает -1 для пустого набора.
 */
export function pickMeowIndex(count: number, lastIndex: number, random: () => number): number {
  if (count <= 0) return -1
  if (count === 1) return 0
  const value = random()
  const scaled = Number.isFinite(value) ? Math.floor(value * count) : 0
  let next = Math.min(count - 1, Math.max(0, scaled))
  if (next === lastIndex) next = (next + 1) % count
  return next
}

/** Длительность аудио в миллисекундах; некорректное значение → fallback. */
export function soundDurationMs(seconds: number | undefined, fallbackMs: number): number {
  if (seconds === undefined || !Number.isFinite(seconds) || seconds <= 0) return fallbackMs
  return Math.round(seconds * 1000)
}

/** Суммарная длительность первых count кадров анимации, мс. */
export function framesDuration(frames: readonly number[], count: number): number {
  const limit = Math.max(0, Math.min(frames.length, Math.trunc(count)))
  let total = 0
  for (let i = 0; i < limit; i += 1) total += frames[i] ?? 0
  return total
}
