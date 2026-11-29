import { describe, expect, it } from 'vitest'
import { entryMetaSchema, linkEntrySchema } from './schema'

const entry = {
  slug: 'example',
  title: 'Пример',
  description: 'Описание',
  createDate: '2026-01-01',
  updateDate: '2026-01-02',
  tags: ['other'],
}

describe('entryMetaSchema', () => {
  it('принимает корректную запись', () => {
    expect(entryMetaSchema.safeParse(entry).success).toBe(true)
  })

  it('не пропускает некалендарную дату', () => {
    expect(entryMetaSchema.safeParse({ ...entry, createDate: '2026-02-31' }).success).toBe(false)
    expect(entryMetaSchema.safeParse({ ...entry, createDate: '2026-13-01' }).success).toBe(false)
    expect(entryMetaSchema.safeParse({ ...entry, createDate: '01.02.2026' }).success).toBe(false)
  })

  it('не пропускает updateDate раньше createDate', () => {
    expect(entryMetaSchema.safeParse({ ...entry, updateDate: '2025-12-31' }).success).toBe(false)
  })

  it('не пропускает повторы и пустой список тегов', () => {
    expect(entryMetaSchema.safeParse({ ...entry, tags: ['other', 'other'] }).success).toBe(false)
    expect(entryMetaSchema.safeParse({ ...entry, tags: [] }).success).toBe(false)
  })
})

describe('linkEntrySchema', () => {
  it('принимает http(s)', () => {
    expect(
      linkEntrySchema.safeParse({
        title: 'Сайт',
        description: 'Описание',
        url: 'https://example.com/',
      }).success,
    ).toBe(true)
  })

  it('не пропускает относительный адрес', () => {
    expect(
      linkEntrySchema.safeParse({
        title: 'Сайт',
        description: 'Описание',
        url: '/playground/',
      }).success,
    ).toBe(false)
  })
})
