import { describe, expect, it } from 'vitest'
import { SAMPLES, sampleImage } from './samples'

function checksum(data: Uint8ClampedArray): number {
  let hash = 0
  for (let index = 0; index < data.length; index += 97) {
    hash = (Math.imul(hash, 31) + (data[index] ?? 0)) >>> 0
  }
  return hash
}

describe('sampleImage', () => {
  it('обе демо-картинки имеют нужный размер и непрозрачны', () => {
    for (const sample of SAMPLES) {
      const image = sampleImage(sample.id)
      expect(image.width).toBe(960)
      expect(image.height).toBe(640)
      for (let index = 3; index < image.data.length; index += 400) {
        expect(image.data[index]).toBe(255)
      }
    }
  })

  it('детерминированы', () => {
    expect(checksum(sampleImage('gradient').data)).toBe(checksum(sampleImage('gradient').data))
    expect(checksum(sampleImage('chart').data)).toBe(checksum(sampleImage('chart').data))
  })

  it('демо-картинки различаются', () => {
    expect(checksum(sampleImage('gradient').data)).not.toBe(checksum(sampleImage('chart').data))
  })
})
