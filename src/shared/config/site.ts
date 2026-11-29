const DEFAULT_SITE_URL = 'https://eldonin.github.io'

/** Абсолютный адрес сайта без завершающего слеша (canonical, og:url, sitemap). */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? DEFAULT_SITE_URL).replace(/\/+$/, '')
export const SITE_NAME = 'Gnozila'
// Год последней сборки: Next.js подставляет NEXT_PUBLIC_BUILD_YEAR только при
// записи через точку (docs/IMPLEMENTATION.md § Конфигурация Next.js). Фолбэк — на случай запуска вне сборки (тесты).
export const SITE_YEAR = process.env.NEXT_PUBLIC_BUILD_YEAR ?? String(new Date().getFullYear())
