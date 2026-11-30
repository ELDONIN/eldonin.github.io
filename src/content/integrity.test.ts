import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import type { Element } from 'hast'
import { visit } from 'unist-util-visit'
import { describe, expect, it } from 'vitest'
import { parseArticle } from '@/features/articles/lib/parse'
import { articles } from './articles.meta'
import { projects } from './projects'
import { widgets } from './widgets'

const ROOT = process.cwd()
const PROJECTS_DIR = path.join(ROOT, 'src/content/projects')
const WIDGETS_DIR = path.join(ROOT, 'src/content/widgets')
const ARTICLES_DIR = path.join(ROOT, 'src/content/articles')
const MEDIA_DIR = path.join(ROOT, 'public/media_articles')

function walk(dir: string): string[] {
  const result: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) result.push(...walk(full))
    else result.push(full)
  }
  return result
}

describe('целостность контента', () => {
  it('папки проектов совпадают с meta.slug и содержат index.tsx', () => {
    const slugs = new Set(projects.map((p) => p.meta.slug))
    const dirs = readdirSync(PROJECTS_DIR).filter((d) => !d.startsWith('.'))
    expect(new Set(dirs)).toEqual(slugs)
    for (const slug of slugs) {
      expect(existsSync(path.join(PROJECTS_DIR, slug, 'index.tsx'))).toBe(true)
    }
  })

  it('папки виджетов совпадают с widget.slug и содержат index.tsx', () => {
    const slugs = new Set(widgets.map((w) => w.slug))
    const dirs = readdirSync(WIDGETS_DIR).filter((d) => !d.startsWith('.'))
    expect(new Set(dirs)).toEqual(slugs)
    for (const slug of slugs) {
      expect(existsSync(path.join(WIDGETS_DIR, slug, 'index.tsx'))).toBe(true)
    }
  })

  it('файлы статей совпадают со slug в мете (скрытые не учитываются)', () => {
    const files = readdirSync(ARTICLES_DIR).filter((f) => f.endsWith('.md'))
    const slugs = new Set(articles.map((a) => a.slug))
    expect(new Set(files.map((f) => f.replace(/\.md$/, '')))).toEqual(slugs)
  })

  it('каждая статья проходит parseArticle', () => {
    for (const a of articles) {
      const source = readFileSync(path.join(ARTICLES_DIR, `${a.slug}.md`), 'utf8')
      expect(() =>
        parseArticle(source, {
          file: `${a.slug}.md`,
          mediaDir: MEDIA_DIR,
          projectSlugs: [...projects.map((p) => p.meta.slug), ...widgets.map((w) => w.slug)],
        }),
      ).not.toThrow()
    }
  })

  it('внутренние ссылки статей ведут на существующие записи и якоря', () => {
    const trees = new Map<string, ReturnType<typeof parseArticle>>()
    for (const article of articles) {
      const source = readFileSync(path.join(ARTICLES_DIR, `${article.slug}.md`), 'utf8')
      trees.set(
        article.slug,
        parseArticle(source, {
          file: `${article.slug}.md`,
          mediaDir: MEDIA_DIR,
          projectSlugs: [...projects.map((p) => p.meta.slug), ...widgets.map((w) => w.slug)],
        }),
      )
    }

    const ids = new Map<string, Set<string>>()
    for (const [slug, tree] of trees) {
      const set = new Set<string>()
      visit(tree, 'element', (node: Element) => {
        const id = node.properties['id']
        if (typeof id === 'string') set.add(id)
      })
      ids.set(slug, set)
    }

    const violations: string[] = []
    for (const article of articles) {
      const source = readFileSync(path.join(ARTICLES_DIR, `${article.slug}.md`), 'utf8')
      for (const match of source.matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)) {
        const href = match[1] ?? ''
        if (/^(https?:|mailto:|\/media_articles\/)/.test(href)) continue
        const [rawPath = '', anchor] = href.split('#')
        if (rawPath === '') {
          if (anchor && !ids.get(article.slug)?.has(anchor)) {
            violations.push(`${article.slug}.md: #${anchor}`)
          }
          continue
        }
        const parts = rawPath.split(/[?#]/)[0]?.split('/').filter(Boolean) ?? []
        const [kind, slug] = parts
        if (kind === 'articles' && slug) {
          if (!trees.has(slug)) violations.push(`${article.slug}.md: ${href} (нет статьи)`)
          else if (anchor && !ids.get(slug)?.has(anchor)) {
            violations.push(`${article.slug}.md: ${href} (нет якоря)`)
          }
        } else if (kind === 'playground' && slug) {
          if (!projects.some((project) => project.meta.slug === slug)) {
            violations.push(`${article.slug}.md: ${href} (нет проекта)`)
          }
        }
      }
    }
    expect(violations).toEqual([])
  })

  it('имена файлов медиа соответствуют правилу', () => {
    for (const name of readdirSync(MEDIA_DIR)) {
      expect(name).toMatch(/^[a-z0-9][a-z0-9._-]*$/)
    }
  })

  it('вариантов изображений нет: один файл — одно изображение', () => {
    const variants = readdirSync(MEDIA_DIR).filter((name) =>
      /-\d+w[.](?:png|jpe?g|webp|avif)$/i.test(name),
    )
    expect(variants, 'варианты <имя>-<ширина>w.<ext> не создаются').toEqual([])
  })

  it('файлы в public/ не крупнее 50 МБ', () => {
    for (const file of walk(path.join(ROOT, 'public'))) {
      const size = statSync(file).size
      expect(size, `${file} крупнее 50 МБ`).toBeLessThanOrEqual(50 * 1024 * 1024)
    }
  })

  it('в public/ есть .nojekyll', () => {
    expect(existsSync(path.join(ROOT, 'public', '.nojekyll'))).toBe(true)
  })
})
