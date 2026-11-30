'use client'

import { useSyncExternalStore } from 'react'
import { parseTagsQuery, urlWithTags } from './collection'

function readUrlTags(): string {
  const params = new URLSearchParams(window.location.search)
  return parseTagsQuery(params.get('tags')).join(',')
}

let current: string | null = null
const listeners = new Set<() => void>()
const SERVER_KEY = ''
const getServerTags = (): string => SERVER_KEY

function emit(): void {
  for (const listener of listeners) listener()
}

/** Снимок выбранных тегов в виде строки — стабильная ссылка для useSyncExternalStore. */
export function getTagsKey(): string {
  if (current === null) current = typeof window === 'undefined' ? '' : readUrlTags()
  return current
}

export function subscribeTags(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Заменяет ?tags= без навигации Next: фильтрация не делает RSC-запрос. */
export function setTags(selected: readonly string[]): void {
  const next = selected.join(',')
  if (getTagsKey() === next) return
  current = next
  window.history.replaceState(
    null,
    '',
    urlWithTags(window.location.pathname, selected, window.location.hash),
  )
  emit()
}

/** Подхватывает ?tags= после навигации Next (переход в запись, back/forward). */
export function syncTagsFromUrl(): void {
  if (typeof window === 'undefined') return
  const next = readUrlTags()
  if (getTagsKey() === next) return
  current = next
  emit()
}

export function useTags(): string {
  return useSyncExternalStore(subscribeTags, getTagsKey, getServerTags)
}
