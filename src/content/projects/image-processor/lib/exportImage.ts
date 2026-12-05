import type { RgbaImage } from './types'

export async function encodeWebpBlob(image: RgbaImage): Promise<Blob> {
  const { encodeWebp } = await import('./webp')
  return encodeWebp(image)
}
