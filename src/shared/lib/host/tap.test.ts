import { describe, expect, it } from 'vitest'
import { isTapGesture, tapSide } from './tap'

const START = { x: 100, y: 100, time: 1000 }

describe('isTapGesture', () => {
  it('короткое малое перемещение — тап', () => {
    expect(isTapGesture(START, { x: 104, y: 103, time: 1200 })).toBe(true)
  })

  it('порог расстояния включительный', () => {
    expect(isTapGesture(START, { x: 110, y: 100, time: 1100 })).toBe(true)
    expect(isTapGesture(START, { x: 111, y: 100, time: 1100 })).toBe(false)
  })

  it('долгое удержание — не тап', () => {
    expect(isTapGesture(START, { x: 100, y: 100, time: 1600 })).toBe(true)
    expect(isTapGesture(START, { x: 100, y: 100, time: 1601 })).toBe(false)
  })

  it('свои пороги переопределяют значения по умолчанию', () => {
    expect(
      isTapGesture(
        START,
        { x: 300, y: 100, time: 3000 },
        { maxDistancePx: 250, maxDurationMs: 5000 },
      ),
    ).toBe(true)
  })
})

describe('tapSide', () => {
  const rect = { left: 20, width: 200 }

  it('левая половина — предыдущий', () => {
    expect(tapSide(100, rect)).toBe(-1)
  })

  it('правая половина — следующий', () => {
    expect(tapSide(121, rect)).toBe(1)
  })

  it('ровно центр считается правой половиной', () => {
    expect(tapSide(120, rect)).toBe(1)
  })
})
