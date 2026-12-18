import { describe, expect, it } from 'vitest'
import {
  bannerFromWord,
  buildHintText,
  clearStoragePrefix,
  composeView,
  readStorageJson,
  removeStorageKey,
  resolveCellFontSize,
  stepIndex,
  buildRows,
  writeStorageJson,
} from './core'
import type { StorageLike } from './types'

class MemoryStorage implements StorageLike {
  private readonly data = new Map<string, string>()

  get length(): number {
    return this.data.size
  }

  key(index: number): string | null {
    return [...this.data.keys()][index] ?? null
  }

  getItem(key: string): string | null {
    return this.data.get(key) ?? null
  }

  setItem(key: string, value: string): void {
    this.data.set(key, value)
  }

  removeItem(key: string): void {
    this.data.delete(key)
  }
}

describe('core: текст и псевдографика', () => {
  it('собирает сегменты строки и помечает символы вне VGA-шрифта', () => {
    const plain = buildRows(['a<b&c'])[0]
    expect(plain?.segments.map((segment) => segment.text).join('')).toBe('a<b&c')

    const marked = buildRows(['a¦b'], [{ row: 0, from: 1, to: 2, cls: 'hl' }])[0]
    expect(marked?.segments).toEqual([
      { text: 'a', cls: undefined, style: undefined },
      { text: '¦', cls: 'hl', cw: true, style: undefined },
      { text: 'b', cls: undefined, style: undefined },
    ])
  })

  it('собирает подсказки и шагает по кругу', () => {
    expect(buildHintText([['A - one', '', 'B - two']])).toEqual(['A - one    B - two'])
    expect(stepIndex(0, 3, 1, false)).toBe(0)
    expect(stepIndex(2, 3, 1, true)).toBe(0)
    expect(stepIndex(0, 3, -1, true)).toBe(2)
  })

  it('баннер из слова состоит из трёх строк', () => {
    const banner = bannerFromWord('AB')
    expect(banner).toHaveLength(3)
    expect(banner[0]).toContain(' ')
  })

  it('подбирает кегль под целые физические пиксели знакоместа', () => {
    expect(resolveCellFontSize(1)).toBe(16)
    expect(resolveCellFontSize(1.25)).toBe(16)
    expect(resolveCellFontSize(1.5)).toBe(16)
    expect(resolveCellFontSize(2)).toBe(16)
    expect(resolveCellFontSize(0)).toBe(16)
    expect(resolveCellFontSize(Number.NaN)).toBe(16)

    for (const dpr of [0.9, 1.1, 1.2, 1.25, 1.5, 1.75, 2, 2.625, 2.8125]) {
      const fontSize = resolveCellFontSize(dpr)
      const cellWidth = (fontSize / 2) * dpr
      const cellHeight = fontSize * dpr
      expect(Math.abs(cellWidth - Math.round(cellWidth))).toBeLessThan(1e-6)
      expect(Math.abs(cellHeight - Math.round(cellHeight))).toBeLessThan(1e-6)
      expect(Math.round(cellHeight)).toBe(Math.round(cellWidth) * 2)
    }
  })
})

describe('core: composeView', () => {
  it('переносит marks и hits на итоговые координаты', () => {
    const view = composeView<{ kind: string; item: number }>([
      {
        lines: ['ab', 'cd'],
        marks: [{ row: 0, from: 1, to: 2, cls: 'hl' }],
        hits: [{ row: 1, from: 0, to: 2, action: { kind: 'card', item: 1 } }],
      },
      { lines: ['x'] },
    ])
    expect(view.width).toBe(2)
    expect(view.lines).toEqual(['ab', 'cd', 'x'])
    expect(view.marks[0]).toMatchObject({ row: 0, from: 1, to: 2 })
    expect(view.hits[0]).toMatchObject({ row: 1, from: 0, to: 2 })
  })
})

describe('core: storage', () => {
  it('читает и пишет JSON, чистит по префиксу', () => {
    const storage = new MemoryStorage()
    writeStorageJson('app:a', { value: 1 }, storage)
    writeStorageJson('app:b', 'text', storage)
    writeStorageJson('other:c', 1, storage)
    expect(readStorageJson<{ value: number }>('app:a', storage)).toEqual({ value: 1 })
    expect(readStorageJson('missing', storage)).toBeNull()

    clearStoragePrefix('app:', storage)
    expect(readStorageJson('app:a', storage)).toBeNull()
    expect(readStorageJson('other:c', storage)).toBe(1)

    removeStorageKey('other:c', storage)
    expect(readStorageJson('other:c', storage)).toBeNull()
  })

  it('не падает без localStorage', () => {
    expect(readStorageJson('app:a', null)).toBeNull()
  })
})
