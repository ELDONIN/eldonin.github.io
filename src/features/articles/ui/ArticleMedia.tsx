/* eslint-disable @next/next/no-img-element -- изображения статичны, next/image не нужен (docs/IMPLEMENTATION.md § Markdown-конвейер статей) */
import type { JSX } from 'react'

/** Подключён как `img`: обычный <img> с lazy loading (docs/IMPLEMENTATION.md § Markdown-конвейер статей). */
export function ArticleMedia({
  src,
  srcSet,
  sizes,
  alt,
  title,
  width,
  height,
  loading,
}: JSX.IntrinsicElements['img']) {
  return (
    <img
      src={src}
      srcSet={srcSet}
      sizes={sizes}
      alt={alt ?? ''}
      title={title}
      width={width}
      height={height}
      loading={loading ?? 'lazy'}
      decoding="async"
    />
  )
}
