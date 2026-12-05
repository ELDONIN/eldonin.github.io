import type { RgbaImage } from './types'

export type SampleId = 'gradient' | 'chart'

export const SAMPLES: readonly { readonly id: SampleId; readonly label: string }[] = [
  { id: 'gradient', label: 'Gradient' },
  { id: 'chart', label: 'Color chart' },
]

const WIDTH = 960
const HEIGHT = 640

function clampChannel(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)))
}

function noise(x: number, y: number, seed: number): number {
  let hash = Math.imul(x + seed, 374761393) ^ Math.imul(y, 668265263)
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177)
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296
}

function createImage(): RgbaImage {
  return {
    width: WIDTH,
    height: HEIGHT,
    data: new Uint8ClampedArray(WIDTH * HEIGHT * 4),
  }
}

function gradientSample(): RgbaImage {
  const image = createImage()
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const u = x / (WIDTH - 1)
      const v = y / (HEIGHT - 1)
      const blob = 60 * Math.exp(-((u - 0.28) * (u - 0.28) + (v - 0.32) * (v - 0.32)) / 0.025)
      const grain = (noise(x, y, 17) - 0.5) * 10
      const r = 128 + 92 * Math.sin(2.2 * u + 1.2 * v + 0.4) + blob + grain
      const g = 128 + 88 * Math.sin(1.6 * v - 1.5 * u + 2.2) + blob * 0.5 + grain
      const b = 128 + 92 * Math.sin(2.7 * (u + v) + 4.1) + blob * 1.4 + grain
      const index = (y * WIDTH + x) * 4
      image.data[index] = clampChannel(r)
      image.data[index + 1] = clampChannel(g)
      image.data[index + 2] = clampChannel(b)
      image.data[index + 3] = 255
    }
  }
  return image
}

const BARS: readonly (readonly [number, number, number])[] = [
  [226, 38, 38],
  [240, 138, 28],
  [242, 220, 46],
  [48, 176, 86],
  [44, 118, 220],
  [138, 72, 206],
]

function chartSample(): RgbaImage {
  const image = createImage()
  const barsBottom = Math.round(HEIGHT * 0.62)
  const steps = 10
  const stepWidth = Math.floor(WIDTH / 2 / steps)

  for (let y = 0; y < barsBottom; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const barIndex = Math.min(BARS.length - 1, Math.floor((x / WIDTH) * BARS.length))
      const bar = BARS[barIndex] ?? [0, 0, 0]
      const stripe = y % 64 < 2 ? 26 : 0
      const index = (y * WIDTH + x) * 4
      image.data[index] = clampChannel(bar[0] - stripe)
      image.data[index + 1] = clampChannel(bar[1] - stripe)
      image.data[index + 2] = clampChannel(bar[2] - stripe)
      image.data[index + 3] = 255
    }
  }

  for (let y = barsBottom; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      let r = 128
      let g = 128
      let b = 128
      if (x < WIDTH / 2) {
        const level = Math.min(steps - 1, Math.floor(x / stepWidth))
        const value = Math.round((level * 255) / (steps - 1))
        r = value
        g = value
        b = value
      }
      if (y - barsBottom < 4 || (x < WIDTH / 2 && x % stepWidth < 2)) {
        r = 20
        g = 20
        b = 20
      }
      const index = (y * WIDTH + x) * 4
      image.data[index] = r
      image.data[index + 1] = g
      image.data[index + 2] = b
      image.data[index + 3] = 255
    }
  }

  const circles: readonly {
    readonly cx: number
    readonly cy: number
    readonly radius: number
    readonly shade: number
  }[] = [
    { cx: WIDTH * 0.6, cy: HEIGHT * 0.82, radius: 52, shade: 245 },
    { cx: WIDTH * 0.75, cy: HEIGHT * 0.82, radius: 52, shade: 10 },
    { cx: WIDTH * 0.9, cy: HEIGHT * 0.82, radius: 52, shade: 128 },
  ]
  for (const circle of circles) {
    for (let y = Math.floor(circle.cy - circle.radius); y < circle.cy + circle.radius; y += 1) {
      for (let x = Math.floor(circle.cx - circle.radius); x < circle.cx + circle.radius; x += 1) {
        if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) continue
        const dx = x - circle.cx
        const dy = y - circle.cy
        if (dx * dx + dy * dy > circle.radius * circle.radius) continue
        const index = (y * WIDTH + x) * 4
        image.data[index] = circle.shade
        image.data[index + 1] = circle.shade
        image.data[index + 2] = circle.shade
        image.data[index + 3] = 255
      }
    }
  }

  return image
}

/** Демо-картинки детерминированы: одинаковый результат при каждом открытии. */
export function sampleImage(id: SampleId): RgbaImage {
  return id === 'chart' ? chartSample() : gradientSample()
}
