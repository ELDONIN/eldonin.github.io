import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { imageSize } from 'image-size'
import { visit } from 'unist-util-visit'
import type { Root } from 'hast'
import { mediaKind } from './mediaKind'
import { findVariants } from './imageVariants'
import { parseImageAlt } from './parseImageAlt'

export interface RehypeMediaOptions {
  mediaDir: string
}

/**
 * Для каждого img: разбирает подпись (размер), определяет вид медиа, для изображений
 * читает реальные размеры и выставляет width/height, для видео/аудио заменяет элемент
 * на video/audio с controls, для документов (pdf) — на ссылку со скачиванием
 * (docs/IMPLEMENTATION.md).
 */
export function rehypeMedia(options: RehypeMediaOptions) {
  let files: string[] = []
  try {
    files = readdirSync(options.mediaDir)
  } catch {
    files = []
  }
  return (tree: Root) => {
    visit(tree, 'element', (node) => {
      if (node.tagName !== 'img') return
      const src = node.properties.src
      if (typeof src !== 'string') return

      const kind = mediaKind(src)
      if (kind === 'document') {
        const rawAlt = typeof node.properties.alt === 'string' ? node.properties.alt : ''
        const label = parseImageAlt(rawAlt).alt || src.split('/').pop() || 'document'
        node.tagName = 'a'
        node.properties = { href: src, download: true }
        node.children = [{ type: 'text', value: label }]
        return
      }

      if (kind !== 'image') {
        const rawAlt = typeof node.properties.alt === 'string' ? node.properties.alt : ''
        const label = parseImageAlt(rawAlt).alt
        node.tagName = kind
        node.properties = {
          src,
          controls: true,
          preload: 'metadata',
          ...(kind === 'video' ? { playsInline: true } : {}),
          ...(label ? { ariaLabel: label } : {}),
        }
        return
      }

      const props = node.properties
      const rawAlt = typeof props.alt === 'string' ? props.alt : undefined
      const parsed = parseImageAlt(rawAlt)
      if (typeof props.alt === 'string') props.alt = parsed.alt

      const fileName = src.replace(/^\/media_articles\//, '')
      let naturalWidth: number | undefined
      let naturalHeight: number | undefined
      try {
        const dims = imageSize(readFileSync(path.join(options.mediaDir, fileName)))
        naturalWidth = dims.width
        naturalHeight = dims.height
      } catch {
        naturalWidth = undefined
        naturalHeight = undefined
      }

      const variants = findVariants(files, fileName)
      if (variants.length > 0) {
        const entries = variants.map((variant) => ({
          url: '/media_articles/' + variant.fileName,
          width: variant.width,
        }))
        if (naturalWidth !== undefined && !entries.some((entry) => entry.width === naturalWidth)) {
          entries.push({ url: '/media_articles/' + fileName, width: naturalWidth })
        }
        props.srcSet = entries
          .map((entry) => entry.url + ' ' + String(entry.width) + 'w')
          .join(', ')
        props.sizes =
          parsed.width !== undefined
            ? String(parsed.width) + 'px'
            : '(max-width: 48rem) 100vw, 64rem'
      }

      if (parsed.width !== undefined && parsed.height !== undefined) {
        props.width = parsed.width
        props.height = parsed.height
      } else if (
        parsed.width !== undefined &&
        naturalWidth !== undefined &&
        naturalHeight !== undefined
      ) {
        props.width = parsed.width
        props.height = Math.round((naturalHeight * parsed.width) / naturalWidth)
      } else if (naturalWidth !== undefined && naturalHeight !== undefined) {
        props.width = naturalWidth
        props.height = naturalHeight
      }
    })
  }
}
