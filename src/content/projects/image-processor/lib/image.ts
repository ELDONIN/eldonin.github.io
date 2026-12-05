import { fitSize } from './fit'
import type { RgbaImage } from './types'

export const MAX_FILE_BYTES = 30 * 1024 * 1024
const MAX_DECODE_SIDE = 8192

async function decodeViaElement(file: File): Promise<ImageBitmap> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.decoding = 'async'
    image.src = url
    await image.decode()
    return await createImageBitmap(image)
  } finally {
    URL.revokeObjectURL(url)
  }
}

function bitmapToImage(bitmap: ImageBitmap): RgbaImage {
  const size = fitSize(bitmap.width, bitmap.height, MAX_DECODE_SIDE)
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Canvas is unavailable in this browser.')

  // Прозрачность заменяем белым: результат всегда непрозрачный и предсказуемый.
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, size.width, size.height)
  context.imageSmoothingQuality = 'high'
  context.drawImage(bitmap, 0, 0, size.width, size.height)

  const data = context.getImageData(0, 0, size.width, size.height).data
  return { width: size.width, height: size.height, data }
}

export async function loadImageFile(file: File): Promise<RgbaImage> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Image is larger than 30 MB. Choose a smaller file.')
  }
  if (file.type !== '' && !file.type.startsWith('image/')) {
    throw new Error('Unsupported file type. Choose an image.')
  }

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    bitmap = await decodeViaElement(file)
  }

  try {
    return bitmapToImage(bitmap)
  } finally {
    bitmap.close()
  }
}
