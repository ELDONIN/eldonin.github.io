import plainWasmUrl from '@jsquash/webp/codec/enc/webp_enc.wasm'
import simdWasmUrl from '@jsquash/webp/codec/enc/webp_enc_simd.wasm'
import type { RgbaImage } from './types'

type EncoderModule = typeof import('@jsquash/webp/encode')

let ready: Promise<EncoderModule> | null = null

/** Модуль и wasm грузятся только при первом экспорте. */
async function loadEncoder(): Promise<EncoderModule> {
  if (!ready) {
    ready = (async () => {
      const encoder = await import('@jsquash/webp/encode')
      await encoder.init({
        locateFile: (path: string) => (path.includes('simd') ? simdWasmUrl : plainWasmUrl),
      })
      return encoder
    })()
  }
  return ready
}

/** Lossless WebP (VP8L) из готового пиксельного буфера. */
export async function encodeWebp(image: RgbaImage): Promise<Blob> {
  const { default: encode } = await loadEncoder()
  const pixels = new Uint8ClampedArray(image.data)
  const data = new ImageData(pixels, image.width, image.height)
  const buffer = await encode(data, { lossless: 1, exact: 1 })
  return new Blob([buffer], { type: 'image/webp' })
}
