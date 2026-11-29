/** Тема сайта: тёмная по умолчанию, светлая по выбору. Выбор хранится в localStorage. */
type Theme = 'dark' | 'light'

const THEME_STORAGE_KEY = 'theme'

/**
 * Скрипт в <head>: выставляет `data-theme` до первой отрисовки,
 * поэтому вспышки чужой темы нет даже у светлой темы.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');document.documentElement.dataset.theme=t==='light'?'light':'dark'}catch(e){}})()`

/** Текущая тема по состоянию документа (его выставил скрипт в <head>). */
function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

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

/** Переключает тему и запоминает выбор. */
export function toggleTheme(): void {
  const next: Theme = currentTheme() === 'dark' ? 'light' : 'dark'
  applyTheme(next)
  saveTheme(next)
}
