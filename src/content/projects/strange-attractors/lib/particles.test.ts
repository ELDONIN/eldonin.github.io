import { describe, expect, it } from 'vitest'
import type { Particle } from '../definitions'
import { translateParticle } from './particles'

describe('translateParticle', () => {
  it('сдвигает позицию частицы', () => {
    const particle = { x: 1, y: 2, z: 3, alpha: 1, size: 1 }
    translateParticle(particle, { x: 10, y: 20, z: 30 })
    expect(particle).toMatchObject({ x: 11, y: 22, z: 33 })
  })

  it('переносит delayedZ и историю задержки', () => {
    const particle = {
      x: 0,
      y: 0,
      z: 0,
      alpha: 1,
      size: 1,
      delayedZ: 5,
      zHistory: [1, 2, 3],
    }
    translateParticle(particle, { x: 0, y: 0, z: 10 })
    expect(particle.delayedZ).toBe(15)
    expect(particle.zHistory).toEqual([11, 12, 13])
  })

  it('не трогает необязательные поля, если их нет', () => {
    const particle: Particle = { x: 0, y: 0, z: 0, alpha: 1, size: 1 }
    translateParticle(particle, { x: 1, y: 1, z: 1 })
    expect(particle.delayedZ).toBeUndefined()
    expect(particle.zHistory).toBeUndefined()
  })
})
