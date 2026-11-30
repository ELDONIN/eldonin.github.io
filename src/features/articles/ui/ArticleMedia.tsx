/* eslint-disable @next/next/no-img-element -- изображения статичны, next/image не нужен (docs/IMPLEMENTATION.md § Markdown-конвейер статей) */
import type { JSX } from 'react'

/** Подключён как `img`: обычный <img> с lazy loading, без `srcset` — одно изображение это один файл (docs/IMPLEMENTATION.md § Markdown-конвейер статей). */
export function ArticleMedia({
  src,
  alt,
  title,
  width,
  height,
  loading,
}: JSX.IntrinsicElements['img']) {
  return (
    <img
      src={src}
      alt={alt ?? ''}
      title={title}
      width={width}
      height={height}
      loading={loading ?? 'lazy'}
      decoding="async"
    />
  )
}
