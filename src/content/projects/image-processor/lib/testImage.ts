import type { RgbaImage } from './types'

/** Вспомогательные картинки только для тестов: в приложение не импортируются. */
export function makeImage(
  width: number,
  height: number,
  pixel: (x: number, y: number) => readonly [number, number, number],
): RgbaImage {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b] = pixel(x, y)
      const index = (y * width + x) * 4
      data[index] = r
      data[index + 1] = g
      data[index + 2] = b
      data[index + 3] = 255
    }
  }
  return { width, height, data }
}

export function solidImage(width: number, height: number, value: number): RgbaImage {
  return makeImage(width, height, () => [value, value, value])
}

export function pixelAt(image: RgbaImage, x: number, y: number): [number, number, number] {
  const index = (y * image.width + x) * 4
  return [image.data[index] ?? 0, image.data[index + 1] ?? 0, image.data[index + 2] ?? 0]
}
