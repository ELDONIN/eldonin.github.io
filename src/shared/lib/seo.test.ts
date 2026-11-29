import { describe, expect, it } from 'vitest'
import { SITE_URL } from '@/shared/config/site'
import { pageMetadata, toCanonicalPath } from './seo'

describe('toCanonicalPath', () => {
  it('добавляет завершающий слеш', () => {
    expect(toCanonicalPath('/playground')).toBe('/playground/')
  })

  it('сохраняет завершающий слеш', () => {
    expect(toCanonicalPath('/playground/')).toBe('/playground/')
  })

  it('отбрасывает query и фрагмент', () => {
    expect(toCanonicalPath('/articles/a?tags=x#y')).toBe('/articles/a/')
  })

  it('корень остаётся /', () => {
    expect(toCanonicalPath('/')).toBe('/')
  })
})

describe('pageMetadata', () => {
  it('SITE_URL — абсолютный адрес без завершающего слеша', () => {
    expect(SITE_URL).toMatch(/^https?:\/\//)
    expect(SITE_URL.endsWith('/')).toBe(false)
  })

  it('canonical — абсолютный адрес со слешем, без query', () => {
    const md = pageMetadata({ title: 'T', description: 'D', path: '/articles/a?tags=x' })
    expect(md.alternates?.canonical).toBe(`${SITE_URL}/articles/a/`)
  })

  it('у статьи type=article', () => {
    const md = pageMetadata({
      title: 'T',
      description: 'D',
      path: '/articles/a/',
      type: 'article',
      publishedTime: '2026-01-01',
      modifiedTime: '2026-01-02',
    })
    const og = md.openGraph as { type?: string; publishedTime?: string } | null | undefined
    expect(og?.type).toBe('article')
    expect(og?.publishedTime).toBe('2026-01-01')
  })
})
