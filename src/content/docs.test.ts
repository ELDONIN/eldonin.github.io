import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { SUPPORTED_MEDIA_EXTENSIONS } from '@/features/articles/lib/mediaKind'
import { articles } from './articles.meta'
import { projects } from './projects'
import { ARTICLE_TAGS, PROJECT_TAGS } from './tags'

const ROOT = process.cwd()
const DOCS = path.join(ROOT, 'docs')

function walk(dir: string): string[] {
  const result: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) result.push(...walk(full))
    else result.push(full)
  }
  return result
}

function read(rel: string): string {
  return readFileSync(path.join(ROOT, rel), 'utf8')
}

function docFiles(): string[] {
  return [
    ...walk(DOCS).filter((file) => file.endsWith('.md')),
    path.join(ROOT, 'README.md'),
    path.join(ROOT, 'AGENTS.md'),
  ]
}

/** Убирает fenced-блоки: примеры кода не должны считаться ссылками. */
function stripFences(markdown: string): string {
  return markdown.replace(/```[\s\S]*?```/g, '')
}

/** Приближение GitHub-slugger: строчные буквы, пробелы → дефисы, пунктуация удаляется. */
function headingSlug(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[`*_~]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
}

function anchorsOf(markdown: string): Set<string> {
  const anchors = new Set<string>()
  for (const match of markdown.matchAll(/^#{1,6}\s+(.+)$/gm)) {
    const title = match[1]
    if (title) anchors.add(headingSlug(title))
  }
  return anchors
}

describe('документация', () => {
  it('каталог токенов в ARCHITECTURE.md совпадает с globals.css', () => {
    const globals = read('src/app/globals.css')
    const defined = [
      ...new Set([...globals.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((match) => match[1] ?? '')),
    ]
    const architecture = read('docs/ARCHITECTURE.md')
    const documented = [
      ...new Set(
        [...architecture.matchAll(/^\|\s*`(--[a-z0-9-]+)`\s*\|/gm)].map((match) => match[1] ?? ''),
      ),
    ]
    expect(documented.sort()).toEqual(defined.sort())
  })

  it('в IMPLEMENTATION.md перечислены все шаги Markdown-конвейера', () => {
    const parse = read('src/features/articles/lib/parse.ts')
    const plugins = [...parse.matchAll(/\.use\((\w+)/g)].map((match) => match[1] ?? '')
    expect(plugins.length).toBeGreaterThan(0)
    const implementation = read('docs/IMPLEMENTATION.md')
    for (const plugin of plugins) {
      const kebab = plugin.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
      expect(
        implementation.includes(plugin) || implementation.includes(kebab),
        `В docs/IMPLEMENTATION.md нет шага ${plugin}`,
      ).toBe(true)
    }
  })

  it('таблица тегов в AUTHORING.md совпадает с закрытыми словарями', () => {
    const authoring = read('docs/AUTHORING.md')
    function tagsFromRow(section: string): string[] {
      const rowPattern = new RegExp(`^\\|\\s*${section}\\s*\\|`)
      const line = authoring.split('\n').find((row) => rowPattern.test(row))
      expect(line, section).toBeDefined()
      return [...(line ?? '').matchAll(/`([a-z0-9-]+)`/g)].map((match) => match[1] ?? '')
    }
    expect(tagsFromRow('Проекты').sort()).toEqual([...PROJECT_TAGS].sort())
    expect(tagsFromRow('Статьи').sort()).toEqual([...ARTICLE_TAGS].sort())
  })

  it('список расширений медиа в AUTHORING.md совпадает с mediaKind.ts', () => {
    const authoring = read('docs/AUTHORING.md')
    const line = authoring.split('\n').find((row) => row.includes('Поддерживаемые расширения'))
    expect(line).toBeDefined()
    const documented = [...(line ?? '').matchAll(/`([a-z0-9]+)`/g)].map((match) => match[1] ?? '')
    expect(documented.sort()).toEqual([...SUPPORTED_MEDIA_EXTENSIONS].sort())
  })

  it('относительные ссылки ведут на существующие файлы и якоря', () => {
    const violations: string[] = []
    for (const file of docFiles()) {
      const text = stripFences(readFileSync(file, 'utf8'))
      for (const match of text.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
        const href = (match[1] ?? '').trim()
        if (!href || /^(https?:|mailto:|\/)/.test(href)) continue
        const [rawTarget, anchor] = href.split('#')
        if (!rawTarget) continue
        const resolved = path.resolve(path.dirname(file), rawTarget)
        if (!existsSync(resolved)) {
          violations.push(`${path.relative(ROOT, file)} → ${href} (нет файла)`)
          continue
        }
        if (anchor && statSync(resolved).isFile()) {
          const anchors = anchorsOf(readFileSync(resolved, 'utf8'))
          if (!anchors.has(anchor)) {
            violations.push(`${path.relative(ROOT, file)} → ${href} (нет якоря)`)
          }
        }
      }
    }
    expect(violations).toEqual([])
  })

  it('ссылки на проекты и статьи в документации существуют в реестрах', () => {
    const text = docFiles()
      .map((file) => readFileSync(file, 'utf8'))
      .join('\n')
    const violations = new Set<string>()
    for (const match of text.matchAll(
      /(?<![\w-])\/(playground|articles)\/([a-z0-9]+(?:-[a-z0-9]+)*)\//g,
    )) {
      const kind = match[1]
      const slug = match[2] ?? ''
      const exists =
        kind === 'playground'
          ? projects.some((project) => project.meta.slug === slug)
          : articles.some((article) => article.slug === slug)
      if (!exists) violations.add(`/${kind ?? ''}/${slug}/`)
    }
    expect([...violations]).toEqual([])
  })
})
