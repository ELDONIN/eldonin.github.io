'use client'

import Link from 'next/link'
import { parseTagsQuery, tagsQuery } from './lib/collection'
import { useTags } from './lib/tagsStore'

interface BackLinkProps {
  basePath: string
  className?: string
}

/** Ссылка «← Back» с сохранением выбранных тегов (docs/IMPLEMENTATION.md § Фильтрация по тегам). */
export function BackLink({ basePath, className }: BackLinkProps) {
  const tagsKey = useTags()
  const tags = parseTagsQuery(tagsKey)
  const href = `${basePath}/${tagsQuery(tags)}`
  return (
    <Link href={href} className={className} lang="en">
      ← Back
    </Link>
  )
}
