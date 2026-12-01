import { describe, expect, it } from 'vitest'
import { isNextNavigationKey, isPrevNavigationKey, wrapIndex } from './navigation'

describe('isNextNavigationKey', () => {
  it('принимает стрелку вправо, D и В в обоих регистрах', () => {
    for (const key of ['ArrowRight', 'd', 'D', 'в', 'В']) {
      expect(isNextNavigationKey(key)).toBe(true)
    }
  })

  it('не принимает чужие клавиши', () => {
    for (const key of ['ArrowLeft', 'a', 'ф', 'c', 'Escape']) {
      expect(isNextNavigationKey(key)).toBe(false)
    }
  })
})

describe('isPrevNavigationKey', () => {
  it('принимает стрелку влево, A и Ф в обоих регистрах', () => {
    for (const key of ['ArrowLeft', 'a', 'A', 'ф', 'Ф']) {
      expect(isPrevNavigationKey(key)).toBe(true)
    }
  })

  it('не принимает чужие клавиши', () => {
    for (const key of ['ArrowRight', 'd', 'в', 'c', 'Escape']) {
      expect(isPrevNavigationKey(key)).toBe(false)
    }
  })
})

describe('wrapIndex', () => {
  it('переходит через границы в обе стороны', () => {
    expect(wrapIndex(0, -1, 5)).toBe(4)
    expect(wrapIndex(4, 1, 5)).toBe(0)
  })

  it('не выходит за пределы даже при большом шаге', () => {
    expect(wrapIndex(1, -7, 5)).toBe(4)
    expect(wrapIndex(1, 12, 5)).toBe(3)
  })

  it('пустой список даёт нулевой индекс', () => {
    expect(wrapIndex(3, 1, 0)).toBe(0)
  })
})
