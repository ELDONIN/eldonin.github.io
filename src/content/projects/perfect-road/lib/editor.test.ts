import { describe, expect, it } from 'vitest'
import { nearestSpokeIndex, spokeDisplayPoint } from './editor'
import { TAU, customShape, type Point } from './wheel'

/** Радиус захвата из компонента. */
const GRAB = 0.24

/** Несимметричная форма: зеркальные индексы отличаются, ошибка сразу видна. */
const ASYMMETRIC = [1.3, 0.7, 1.1, 0.8, 1.4, 0.6, 1.0, 0.9] as const

describe('редактор формы: попадание по точкам', () => {
  it('экранная позиция точки зеркальна математической по y', () => {
    const spoke = 1.2
    const angle = TAU / 8
    const display = spokeDisplayPoint([spoke, spoke, spoke, spoke, spoke, spoke, spoke, spoke], 1)
    expect(display.x).toBeCloseTo(spoke * Math.cos(angle), 9)
    expect(display.y).toBeCloseTo(-spoke * Math.sin(angle), 9)
  })

  it('указатель на видимой точке выбирает именно её', () => {
    for (let index = 0; index < ASYMMETRIC.length; index += 1) {
      const pointer = spokeDisplayPoint(ASYMMETRIC, index)
      expect(nearestSpokeIndex(ASYMMETRIC, pointer, GRAB), `точка ${String(index)}`).toBe(index)
    }
  })

  it('точки с одинаковым радиусом различаются по углу', () => {
    const circle = customShape([1, 1, 1, 1, 1, 1, 1, 1]).spokes
    for (let index = 0; index < circle.length; index += 1) {
      const pointer: Point = spokeDisplayPoint(circle, index)
      expect(nearestSpokeIndex(circle, pointer, GRAB)).toBe(index)
    }
  })

  it('из двух близких точек выигрывает ближайшая', () => {
    const close = [0.25, 0.25, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3]
    const first = spokeDisplayPoint(close, 0)
    const second = spokeDisplayPoint(close, 1)
    const toward = (from: Point, to: Point, t: number): Point => ({
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t,
    })

    expect(nearestSpokeIndex(close, first, GRAB)).toBe(0)
    expect(nearestSpokeIndex(close, second, GRAB)).toBe(1)
    // Чуть ближе к первой — первая, чуть ближе ко второй — вторая.
    expect(nearestSpokeIndex(close, toward(first, second, 0.1), GRAB)).toBe(0)
    expect(nearestSpokeIndex(close, toward(second, first, 0.1), GRAB)).toBe(1)
  })

  it('нажатие далеко от точек ничего не выбирает', () => {
    expect(nearestSpokeIndex(ASYMMETRIC, { x: 0, y: 0 }, GRAB)).toBeNull()
    expect(nearestSpokeIndex(ASYMMETRIC, { x: 3, y: 3 }, GRAB)).toBeNull()
    expect(nearestSpokeIndex([], { x: 0.1, y: 0.1 }, GRAB)).toBeNull()
  })
})
