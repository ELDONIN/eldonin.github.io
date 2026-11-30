import { describe, expect, it } from 'vitest'
import { framesDuration, pickMeowIndex, soundDurationMs } from './pet'

describe('pickMeowIndex', () => {
  it('возвращает -1 для пустого набора', () => {
    expect(pickMeowIndex(0, -1, () => 0)).toBe(-1)
  })

  it('возвращает 0 для единственного звука', () => {
    expect(pickMeowIndex(1, 0, () => 0.99)).toBe(0)
  })

  it('не повторяет предыдущий индекс', () => {
    expect(pickMeowIndex(4, 2, () => 2 / 4)).toBe(3)
  })

  it('берёт первый и последний индекс по random', () => {
    expect(pickMeowIndex(4, -1, () => 0)).toBe(0)
    expect(pickMeowIndex(4, -1, () => 0.999)).toBe(3)
  })

  it('сдвигает последний индекс по кругу', () => {
    expect(pickMeowIndex(4, 3, () => 0.999)).toBe(0)
  })

  it('устойчив к random вне диапазона', () => {
    expect(pickMeowIndex(4, -1, () => 1)).toBe(3)
    expect(pickMeowIndex(4, -1, () => -1)).toBe(0)
    expect(pickMeowIndex(4, -1, () => Number.NaN)).toBe(0)
  })
})

describe('soundDurationMs', () => {
  it('переводит секунды в миллисекунды', () => {
    expect(soundDurationMs(12.448707, 1500)).toBe(12449)
  })

  it('округляет дробные миллисекунды', () => {
    expect(soundDurationMs(0.4996, 1500)).toBe(500)
  })

  it.each([undefined, Number.NaN, 0, -1])('возвращает fallback для %s', (value) => {
    expect(soundDurationMs(value, 1500)).toBe(1500)
  })
})

describe('framesDuration', () => {
  const frames = [150, 150, 150, 150, 150, 150, 150]

  it('суммирует первые кадры до нужного', () => {
    expect(framesDuration(frames, 1)).toBe(150)
    expect(framesDuration(frames, 3)).toBe(450)
    expect(framesDuration(frames, 4)).toBe(600)
  })

  it('не выходит за границы массива', () => {
    expect(framesDuration(frames, 0)).toBe(0)
    expect(framesDuration(frames, -3)).toBe(0)
    expect(framesDuration(frames, 99)).toBe(1050)
    expect(framesDuration([], 4)).toBe(0)
  })
})
