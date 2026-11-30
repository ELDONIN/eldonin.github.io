import { describe, expect, it } from 'vitest'
import { findVariants, parseVariantName } from './imageVariants'

describe('parseVariantName', () => {
  it('распознаёт ширину и расширение', () => {
    expect(parseVariantName('photo-640w.webp')).toEqual({ stem: 'photo', width: 640, ext: 'webp' })
  })

  it('не трогает обычные имена и svg', () => {
    expect(parseVariantName('photo.webp')).toBeNull()
    expect(parseVariantName('icon-32w.svg')).toBeNull()
  })
})

describe('findVariants', () => {
  it('возвращает только варианты того же файла, по возрастанию ширины', () => {
    const files = [
      'cat.webp',
      'cat-1280w.webp',
      'cat-640w.webp',
      'other-640w.webp',
      'cat-640w.avif',
    ]
    expect(findVariants(files, 'cat.webp').map((v) => v.width)).toEqual([640, 1280])
  })

  it('без вариантов — пустой список', () => {
    expect(findVariants(['cat.webp'], 'cat.webp')).toEqual([])
  })
})
