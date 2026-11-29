/**
 * Токены темы сайта для сцен (canvas) и клиентских диаграмм.
 * Значения читаются из CSS, поэтому тема переключается без перезагрузки.
 */
export interface HostTokens {
  /** `--bg` */
  background: string
  /** `--fg` */
  foreground: string
  /** `--muted` */
  muted: string
  /** `--border` */
  border: string
  /** `--code-bg` */
  codeBackground: string
  /** `--accent` */
  accent: string
  /** `--surface-deep` — глубокий фон сцен */
  scene: string
}

const EMPTY_TOKENS: HostTokens = {
  background: '',
  foreground: '',
  muted: '',
  border: '',
  codeBackground: '',
  accent: '',
  scene: '',
}

/**
 * Читает токены темы из `document.documentElement`.
 * Один вызов `getComputedStyle` на все значения: не дёргать внутри кадра.
 */
export function readHostTokens(): HostTokens {
  if (typeof document === 'undefined') return EMPTY_TOKENS
  const style = getComputedStyle(document.documentElement)
  const read = (token: string): string => style.getPropertyValue(token).trim()
  return {
    background: read('--bg'),
    foreground: read('--fg'),
    muted: read('--muted'),
    border: read('--border'),
    codeBackground: read('--code-bg'),
    accent: read('--accent'),
    scene: read('--surface-deep'),
  }
}

/** Вызывает callback после смены `data-theme`. Возвращает функцию отписки. */
export function onThemeChange(callback: () => void): () => void {
  const observer = new MutationObserver(callback)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  })
  return () => {
    observer.disconnect()
  }
}
