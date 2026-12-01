import { describe, expect, it } from 'vitest'
import { pickActiveClaim } from './keys'

describe('pickActiveClaim', () => {
  it('без видимых блоков активного владельца нет', () => {
    expect(
      pickActiveClaim([
        { id: 1, visible: false, activatedAt: 3 },
        { id: 2, visible: false, activatedAt: 1 },
      ]),
    ).toBeNull()
  })

  it('по умолчанию клавиши у первого видимого блока в порядке регистрации', () => {
    expect(
      pickActiveClaim([
        { id: 1, visible: true, activatedAt: 0 },
        { id: 2, visible: true, activatedAt: 0 },
      ]),
    ).toBe(1)
  })

  it('взаимодействие переводит клавиши на этот блок', () => {
    expect(
      pickActiveClaim([
        { id: 1, visible: true, activatedAt: 0 },
        { id: 2, visible: true, activatedAt: 7 },
      ]),
    ).toBe(2)
  })

  it('невидимый блок не перехватывает клавиши, даже если был активным', () => {
    expect(
      pickActiveClaim([
        { id: 1, visible: true, activatedAt: 1 },
        { id: 2, visible: false, activatedAt: 9 },
      ]),
    ).toBe(1)
  })

  it('порядок регистрации решает только при равной давности', () => {
    expect(
      pickActiveClaim([
        { id: 4, visible: true, activatedAt: 2 },
        { id: 5, visible: true, activatedAt: 2 },
      ]),
    ).toBe(4)
  })
})
