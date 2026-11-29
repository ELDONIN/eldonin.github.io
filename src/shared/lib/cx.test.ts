import { describe, expect, it } from 'vitest'
import { cx } from './cx'

describe('cx', () => {
  it('склеивает имена через пробел', () => {
    expect(cx('a', 'b')).toBe('a b')
  })

  it('пропускает пустые значения', () => {
    expect(cx('a', undefined, false, null, 'c')).toBe('a c')
  })

  it('без значений — пустая строка', () => {
    expect(cx()).toBe('')
  })
})
