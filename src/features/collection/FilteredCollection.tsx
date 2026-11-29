'use client'

import { useMemo } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import type { EntryMeta } from '@/features/collection/model'
import { CollectionList } from './CollectionList'
import { filterByTags, keepKnownTags, parseTagsQuery, tagsQuery } from './lib/collection'

interface FilteredCollectionProps {
  entries: readonly EntryMeta[]
  basePath: string
  selectedSlug: string | null
  /** Теги раздела считаются один раз в SplitLayout. */
  allTags: readonly string[]
}

export function FilteredCollection({
  entries,
  basePath,
  selectedSlug,
  allTags,
}: FilteredCollectionProps) {
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const router = useRouter()

  const selectedTags = useMemo(
    () => keepKnownTags(parseTagsQuery(searchParams.get('tags')), allTags),
    [searchParams, allTags],
  )
  const filtered = useMemo(() => filterByTags(entries, selectedTags), [entries, selectedTags])

  function toggleTag(tag: string) {
    const next = selectedTags.includes(tag)
      ? selectedTags.filter((t) => t !== tag)
      : [...selectedTags, tag]
    router.replace(`${pathname}${tagsQuery(next)}`, { scroll: false })
  }

  return (
    <CollectionList
      entries={filtered}
      basePath={basePath}
      selectedSlug={selectedSlug}
      allTags={allTags}
      selectedTags={selectedTags}
      onTagToggle={toggleTag}
    />
  )
}
