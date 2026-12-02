import { describe, expect, it } from 'vitest'
import { pinchDistance, pinchMidpoint, pinchZoom } from './pinch'

describe('pinchDistance', () => {
  it('считает расстояние между пальцами', () => {
    expect(pinchDistance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5)
  })

  it('не даёт нулевую дистанцию при совпавших точках', () => {
    expect(pinchDistance({ x: 10, y: 10 }, { x: 10, y: 10 })).toBe(1)
  })
})

describe('pinchMidpoint', () => {
  it('возвращает середину между пальцами', () => {
    expect(pinchMidpoint({ x: 0, y: 10 }, { x: 4, y: -6 })).toEqual({ x: 2, y: 2 })
  })
})

describe('pinchZoom', () => {
  it('разведение пальцев увеличивает масштаб', () => {
    expect(pinchZoom(1, 100, 200, 0.5, 4.8)).toBe(2)
  })

  it('сближение пальцев уменьшает масштаб', () => {
    expect(pinchZoom(1, 200, 100, 0.5, 4.8)).toBe(0.5)
  })

  it('ограничивает масштаб сверху и снизу', () => {
    expect(pinchZoom(1, 100, 1000, 0.55, 4.8)).toBe(4.8)
    expect(pinchZoom(1, 1000, 100, 0.55, 4.8)).toBe(0.55)
  })

  it('нулевая стартовая дистанция оставляет масштаб в границах', () => {
    expect(pinchZoom(2, 0, 100, 0.5, 4.8)).toBe(2)
    expect(pinchZoom(10, 0, 100, 0.5, 4.8)).toBe(4.8)
  })
})
