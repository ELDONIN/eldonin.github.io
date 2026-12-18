import { describe, expect, it } from 'vitest'
import type { AsciiArt } from '../ascii-arts'
import type { AppContext } from '../types'
import { createArtViewProgram } from './arts'

function art(caption: string): AsciiArt {
  return { caption, lines: ['x'], width: 1, height: 1 }
}

function setup() {
  const program = createArtViewProgram()
  const state = program.createState()
  const ctx = {
    setActiveProgram() {},
    returnToMenu() {},
  } as unknown as AppContext
  program.enter?.(state, ctx, [[art('a'), art('b'), art('c')], 0])
  return { program, state, ctx }
}

function key(value: string, shiftKey = false): KeyboardEvent {
  return {
    key: value,
    shiftKey,
    repeat: false,
    preventDefault() {},
  } as KeyboardEvent
}

describe('arts view: клавиши браузерного скролла', () => {
  it('Space и PageDown листают вперёд, Shift+Space и PageUp — назад', () => {
    const { program, state, ctx } = setup()
    let prevented = 0
    const press = (value: string, shiftKey = false): void => {
      program.onKeyDown?.(state, ctx, {
        key: value,
        shiftKey,
        repeat: false,
        preventDefault() {
          prevented += 1
        },
      } as KeyboardEvent)
    }

    press(' ')
    expect(prevented).toBe(1)
    expect(state.index).toBe(1)
    press('PageDown')
    expect(state.index).toBe(2)
    press('PageUp')
    expect(state.index).toBe(1)
    press(' ', true)
    expect(state.index).toBe(0)
    expect(prevented).toBe(4)
  })

  it('Home и End открывают первый и последний арт', () => {
    const { program, state, ctx } = setup()
    program.onKeyDown?.(state, ctx, key('End'))
    expect(state.index).toBe(2)
    program.onKeyDown?.(state, ctx, key('Home'))
    expect(state.index).toBe(0)
  })
})
