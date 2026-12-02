import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { articles } from '@/content/articles.meta'
import { projects } from '@/content/projects'

const ROOT = process.cwd()
const OUT = path.join(ROOT, 'out')
const INDEX = path.join(OUT, 'index.html')

/** Самый новый mtime в файле или каталоге (без node_modules, .git, .next, out). */
function newestMtime(target: string): number {
  const stat = statSync(target)
  if (!stat.isDirectory()) return stat.mtimeMs
  let newest = stat.mtimeMs
  for (const entry of readdirSync(target, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue
    newest = Math.max(newest, newestMtime(path.join(target, entry.name)))
  }
  return newest
}

function htmlFiles(dir: string): string[] {
  const result: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('_') || entry.name.startsWith('.')) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) result.push(...htmlFiles(full))
    else if (entry.name.endsWith('.html')) result.push(full)
  }
  return result
}

const buildMtime = existsSync(INDEX) ? statSync(INDEX).mtimeMs : 0
const sourceMtime = Math.max(
  newestMtime(path.join(ROOT, 'src')),
  newestMtime(path.join(ROOT, 'public')),
  statSync(path.join(ROOT, 'next.config.ts')).mtimeMs,
  statSync(path.join(ROOT, 'package.json')).mtimeMs,
)
// `pnpm test` без предварительной сборки не должен проверять вчерашний out/.
const stale = buildMtime < sourceMtime

/**
 * Проверки готовой статики. Запускаются после `pnpm build` (порядок в `pnpm check`);
 * без собранного или устаревшего `out/` блок пропускается.
 */
describe.skipIf(buildMtime === 0 || stale)('статическая сборка', () => {
  it('корень редиректит на /playground/ без JavaScript', () => {
    const html = readFileSync(INDEX, 'utf8')
    expect(html).toMatch(/http-equiv="refresh"/i)
    expect(html).toContain('url=/playground/')
    // Запасная ссылка остаётся в разметке, но визуально скрыта до перехода.
    expect(html).toContain('Go to Playground')
    expect(html).not.toContain('__next_error__')
    expect(html).not.toContain('NEXT_REDIRECT')
  })

  it('страницы контента и служебные файлы на месте', () => {
    for (const project of projects) {
      expect(
        existsSync(path.join(OUT, 'playground', project.meta.slug, 'index.html')),
        project.meta.slug,
      ).toBe(true)
    }
    for (const article of articles) {
      expect(existsSync(path.join(OUT, 'articles', article.slug, 'index.html')), article.slug).toBe(
        true,
      )
    }
    for (const file of ['404.html', 'sitemap.xml', 'robots.txt', '.nojekyll']) {
      expect(existsSync(path.join(OUT, file)), file).toBe(true)
    }
  })

  it('все локальные ссылки на ассеты ведут на существующие файлы', () => {
    for (const htmlPath of htmlFiles(OUT)) {
      const html = readFileSync(htmlPath, 'utf8')
      for (const match of html.matchAll(/(?:src|href)="(\/[^"#?]+)"/g)) {
        const ref = match[1]
        if (ref === undefined) continue
        const file = path.join(OUT, decodeURIComponent(ref).replace(/^\//, ''))
        expect(
          existsSync(file) || existsSync(path.join(file, 'index.html')),
          `${path.relative(OUT, htmlPath)}: ${ref}`,
        ).toBe(true)
      }
    }
  })
})
