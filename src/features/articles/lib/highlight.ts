import { createHighlighter, type Highlighter } from 'shiki'

/** Языки, которые подсвечиваются; для остальных — обычный <pre>. */
export const LANGS = [
  'ts',
  'tsx',
  'js',
  'jsx',
  'json',
  'css',
  'html',
  'bash',
  'python',
  'yaml',
  'md',
  'diff',
  'text',
]

/** Две темы сразу: в разметке остаются CSS-переменные, переключает их тема сайта. */
export const THEMES = { light: 'github-light', dark: 'github-dark' } as const

let highlighterPromise: Promise<Highlighter> | null = null

function getHighlighter(): Promise<Highlighter> {
  highlighterPromise ??= createHighlighter({
    themes: [THEMES.light, THEMES.dark],
    langs: LANGS,
  })
  return highlighterPromise
}

/** HTML с двумя палитрами (`--shiki-light`/`--shiki-dark`); тему выбирает CSS сайта. */
export async function highlightCode(code: string, lang: string): Promise<string> {
  const highlighter = await getHighlighter()
  return highlighter.codeToHtml(code, {
    lang,
    themes: THEMES,
    defaultColor: false,
  })
}
