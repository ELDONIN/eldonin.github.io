/** Тема сайта: тёмная по умолчанию, светлая по выбору. Выбор хранится в localStorage. */
export type Theme = 'dark' | 'light'

const THEME_STORAGE_KEY = 'theme'

/**
 * Скрипт в <head>: выставляет `data-theme` до первой отрисовки,
 * поэтому вспышки чужой темы нет даже у светлой темы.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');document.documentElement.dataset.theme=t==='light'?'light':'dark'}catch(e){}})()`

function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme
}

function saveTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    /* хранилище недоступно — тема живёт до перезагрузки */
  }
}

let current: Theme | null = null
let observer: MutationObserver | null = null
const listeners = new Set<() => void>()

function readTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

function emitThemeChange(): void {
  for (const listener of listeners) listener()
}

/** theme-color берётся из токена --bg: в SSR литералы не нужны. */
function syncThemeColor(): void {
  const background = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()
  if (!background) return
  let meta = document.querySelector('meta[name="theme-color"]')
  if (!meta) {
    meta = document.createElement('meta')
    meta.setAttribute('name', 'theme-color')
    document.head.append(meta)
  }
  meta.setAttribute('content', background)
}

function ensureObserver(): void {
  if (observer !== null || typeof document === 'undefined') return
  if (current === null) current = readTheme()
  syncThemeColor()
  observer = new MutationObserver(() => {
    const next = readTheme()
    if (next === current) return
    current = next
    syncThemeColor()
    emitThemeChange()
  })
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
}

/** Текущая тема для useSyncExternalStore (на сервере — тёмная). */
export function getTheme(): Theme {
  if (typeof document === 'undefined') return 'dark'
  if (current === null) current = readTheme()
  return current
}

/** Один MutationObserver на приложение: шапка, диаграммы и canvas-проекты. */
export function subscribeTheme(listener: () => void): () => void {
  ensureObserver()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Переключает тему и запоминает выбор. */
export function toggleTheme(): void {
  const next: Theme = getTheme() === 'dark' ? 'light' : 'dark'
  applyTheme(next)
  current = next
  syncThemeColor()
  emitThemeChange()
  saveTheme(next)
}
