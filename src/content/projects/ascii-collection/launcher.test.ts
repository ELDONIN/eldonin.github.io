import { describe, expect, it } from 'vitest'
import { createLauncher } from './launcher'

describe('launcher: сохранение вкладки', () => {
  it('по умолчанию вкладка не выбрана', () => {
    expect(createLauncher().serialize()).toEqual({ tab: null })
  })

  it('восстанавливает допустимую вкладку и отбрасывает неизвестную', () => {
    const launcher = createLauncher()
    launcher.restore({ tab: 2 })
    expect(launcher.serialize()).toEqual({ tab: 2 })

    launcher.restore({ tab: 999 })
    expect(launcher.serialize()).toEqual({ tab: null })

    launcher.restore({ tab: 'arts' })
    expect(launcher.serialize()).toEqual({ tab: null })
  })

  it('reset сбрасывает вкладку', () => {
    const launcher = createLauncher()
    launcher.restore({ tab: 1 })
    launcher.reset()
    expect(launcher.serialize()).toEqual({ tab: null })
  })
})
