'use client'

import { useLayoutEffect, useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import type { EntryMeta } from '@/features/collection/model'
import { CollectionList } from './CollectionList'
import { filterByTags, keepKnownTags, parseTagsQuery } from './lib/collection'
import { setTags, syncTagsFromUrl, useTags } from './lib/tagsStore'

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

  const tagsKey = useTags()

  // useSearchParams — только вход для навигации Next; запись идёт через history.replaceState.
  // Layout-effect синхронизирует store до отрисовки: при смене раздела фильтр не мигает.
  useLayoutEffect(() => {
    syncTagsFromUrl()
  }, [searchParams])

  const selectedTags = useMemo(
    () => keepKnownTags(parseTagsQuery(tagsKey), allTags),
    [tagsKey, allTags],
  )
  const filtered = useMemo(() => filterByTags(entries, selectedTags), [entries, selectedTags])

  function toggleTag(tag: string) {
    const next = selectedTags.includes(tag)
      ? selectedTags.filter((t) => t !== tag)
      : [...selectedTags, tag]
    setTags(next)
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
