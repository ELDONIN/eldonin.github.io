import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { articles } from '@/content/articles.meta'
import { projects } from '@/content/projects'

const OUT = path.join(process.cwd(), 'out')
const INDEX = path.join(OUT, 'index.html')

/**
 * Проверки готовой статики. Запускаются после `pnpm build` (порядок в `pnpm check`);
 * без собранного `out/` блок пропускается, чтобы `pnpm test` работал сам по себе.
 */
describe.skipIf(!existsSync(INDEX))('статическая сборка', () => {
  it('корень редиректит на /playground/ без JavaScript', () => {
    const html = readFileSync(INDEX, 'utf8')
    expect(html).toMatch(/http-equiv="refresh"/i)
    expect(html).toContain('url=/playground/')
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
    const html = readFileSync(INDEX, 'utf8')
    for (const match of html.matchAll(/(?:src|href)="(\/[^"#?]+)"/g)) {
      const ref = match[1]
      if (ref === undefined) continue
      const file = path.join(OUT, ref.replace(/^\//, ''))
      expect(existsSync(file) || existsSync(path.join(file, 'index.html')), ref).toBe(true)
    }
  })
})
