import { describe, expect, it } from 'vitest'
import {
  FLING_TAU,
  SCROLL_TAU,
  approachScroll,
  clampScroll,
  flingTarget,
  sampleVelocity,
  wheelScrollRows,
} from './scroll'

describe('wheelScrollRows', () => {
  it('переводит пиксели в строки: щелчок ~3 строки при клетке 16px', () => {
    expect(wheelScrollRows(100, 0, 16, 30)).toBeCloseTo(3.125, 5)
    expect(wheelScrollRows(-100, 0, 16, 30)).toBeCloseTo(-3.125, 5)
  })

  it('мелкая трекпадная дельта остаётся дробной', () => {
    expect(wheelScrollRows(8, 0, 16, 30)).toBeCloseTo(0.25, 5)
  })

  it('учитывает deltaMode строк и страниц', () => {
    expect(wheelScrollRows(3, 1, 16, 30)).toBe(3)
    expect(wheelScrollRows(1, 2, 16, 30)).toBe(12)
  })

  it('ограничивает одно событие и отбрасывает мусор', () => {
    expect(wheelScrollRows(100000, 0, 16, 30)).toBe(12)
    expect(wheelScrollRows(-100000, 0, 16, 30)).toBe(-12)
    expect(wheelScrollRows(0, 0, 16, 30)).toBe(0)
    expect(wheelScrollRows(Number.NaN, 0, 16, 30)).toBe(0)
  })

  it('не делит на ноль и работает с фолбэком высоты клетки', () => {
    expect(wheelScrollRows(100, 0, 0, 30)).toBeCloseTo(3.125, 5)
    expect(wheelScrollRows(100, 0, Number.NaN, 30)).toBeCloseTo(3.125, 5)
  })
})

describe('clampScroll', () => {
  it('держит диапазон [0, max]', () => {
    expect(clampScroll(-5, 20)).toBe(0)
    expect(clampScroll(25, 20)).toBe(20)
    expect(clampScroll(7, 20)).toBe(7)
    expect(clampScroll(7, -3)).toBe(0)
    expect(clampScroll(Number.NaN, 20)).toBe(0)
  })
})

describe('approachScroll', () => {
  it('сходится к цели и снапается', () => {
    let value = 0
    let done = false
    for (let i = 0; i < 200 && !done; i += 1) {
      const step = approachScroll(value, 3, 0.016)
      value = step.value
      done = step.done
    }
    expect(done).toBe(true)
    expect(value).toBe(3)
  })

  it('не зависит от частоты кадров', () => {
    const coarse = approachScroll(0, 10, 0.1, SCROLL_TAU).value
    let fine = 0
    for (let i = 0; i < 10; i += 1) {
      fine = approachScroll(fine, 10, 0.01, SCROLL_TAU).value
    }
    expect(fine).toBeCloseTo(coarse, 5)
  })

  it('сразу завершается у цели и при нулевом dt не двигается', () => {
    expect(approachScroll(4.01, 4, 0.016)).toEqual({ value: 4, done: true })
    expect(approachScroll(0, 5, 0)).toEqual({ value: 0, done: false })
    expect(approachScroll(0, 5, -1)).toEqual({ value: 0, done: false })
  })
})

describe('flingTarget', () => {
  it('проецирует скорость с постоянной затухания', () => {
    expect(flingTarget(10, 40, 100)).toBeCloseTo(10 + 40 * FLING_TAU, 5)
  })

  it('ограничивает скорость и не выходит за границы списка', () => {
    expect(flingTarget(0, 100000, 100)).toBeCloseTo(64 * FLING_TAU, 5)
    expect(flingTarget(0, -100000, 100)).toBe(0)
    expect(flingTarget(98, 40, 100)).toBe(100)
    expect(flingTarget(Number.NaN, 10, 100)).toBe(0)
    expect(flingTarget(10, Number.NaN, 100)).toBe(10)
  })
})

describe('sampleVelocity', () => {
  it('сглаживает мгновенную скорость', () => {
    expect(sampleVelocity(0, 2, 0.1)).toBeCloseTo(7, 5)
    expect(sampleVelocity(10, 2, 0.1)).toBeCloseTo(10 + (20 - 10) * 0.35, 5)
  })

  it('игнорирует некорректный dt и сохраняет прошлую скорость', () => {
    expect(sampleVelocity(12, 2, 0)).toBe(12)
    expect(sampleVelocity(12, 2, -0.1)).toBe(12)
    expect(sampleVelocity(12, Number.NaN, 0.1)).toBe(12)
  })
})
