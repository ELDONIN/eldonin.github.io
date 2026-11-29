/* eslint-disable @next/next/no-img-element -- изображения статичны, next/image не нужен (docs/IMPLEMENTATION.md § Markdown-конвейер статей) */
import type { JSX } from 'react'

/** Подключён как `img`: обычный <img> с lazy loading (docs/IMPLEMENTATION.md § Markdown-конвейер статей). */
export function ArticleMedia({ src, alt, title, width, height }: JSX.IntrinsicElements['img']) {
  return (
    <img
      src={src}
      alt={alt ?? ''}
      title={title}
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
    />
  )
}
