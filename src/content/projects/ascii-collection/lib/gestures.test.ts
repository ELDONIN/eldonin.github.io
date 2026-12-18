import { describe, expect, it } from 'vitest'
import { horizontalSwipeDirection, scrollRowsForDrag } from './gestures'

describe('scrollRowsForDrag', () => {
  it('переводит вертикальное смещение в дробные строки', () => {
    expect(scrollRowsForDrag(-32, 16)).toBe(2)
    expect(scrollRowsForDrag(32, 16)).toBe(-2)
    expect(scrollRowsForDrag(-8, 16)).toBe(0.5)
  })

  it('не делит на некорректную высоту', () => {
    expect(scrollRowsForDrag(-32, 0)).toBe(0)
    expect(scrollRowsForDrag(Number.NaN, 16)).toBe(0)
  })
})

describe('horizontalSwipeDirection', () => {
  it('распознаёт горизонтальный свайп', () => {
    expect(horizontalSwipeDirection(60, 5)).toBe(1)
    expect(horizontalSwipeDirection(-60, 5)).toBe(-1)
  })

  it('игнорирует короткое и вертикальное движение', () => {
    expect(horizontalSwipeDirection(30, 5)).toBe(0)
    expect(horizontalSwipeDirection(60, 50)).toBe(0)
  })
})
