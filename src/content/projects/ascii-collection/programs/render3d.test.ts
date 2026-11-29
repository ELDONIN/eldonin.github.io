import { describe, expect, it } from 'vitest'
import {
  clamp,
  crossVec3,
  normalizeAngle360,
  normalizeSliderValue,
  quatFromAxisAngle,
  quatMultiply,
  quatNormalize,
  quatRotateVec3,
} from './render3d'

describe('render3d: математика', () => {
  it('нормализует кватернионы и вращает вектор', () => {
    const halfTurn = quatFromAxisAngle([0, 1, 0], Math.PI)
    expect(quatNormalize(halfTurn)).toEqual(halfTurn)
    const rotated = quatRotateVec3(halfTurn, [1, 0, 0])
    expect(rotated[0]).toBeCloseTo(-1)
    expect(rotated[1]).toBeCloseTo(0)
    expect(rotated[2]).toBeCloseTo(0)
  })

  it('умножает кватернионы и сохраняет длину', () => {
    const a = quatFromAxisAngle([0, 1, 0], 0.5)
    const b = quatFromAxisAngle([1, 0, 0], 0.25)
    const result = quatNormalize(quatMultiply(a, b))
    const length = Math.hypot(result[0], result[1], result[2], result[3])
    expect(length).toBeCloseTo(1)
  })

  it('считает векторное произведение', () => {
    expect(crossVec3([1, 0, 0], [0, 1, 0])).toEqual([0, 0, 1])
  })

  it('нормализует слайдеры и углы', () => {
    expect(clamp(0, 1, 2)).toBe(1)
    expect(normalizeAngle360(-10)).toBe(350)
    expect(normalizeAngle360(725)).toBe(5)
    expect(normalizeSliderValue('light_yaw', -10)).toBe(350)
    expect(normalizeSliderValue('light_pitch', 100)).toBe(90)
  })
})
