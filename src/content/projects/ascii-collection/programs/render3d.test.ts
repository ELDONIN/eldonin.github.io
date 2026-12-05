import { describe, expect, it } from 'vitest'
import { DRAG_BUTTON } from '../core'
import type { AppContext } from '../types'
import {
  clamp,
  createRender3DProgram,
  crossVec3,
  normalizeAngle360,
  normalizeSliderValue,
  quatFromAxisAngle,
  quatMultiply,
  quatNormalize,
  quatRotateVec3,
  sanitizeFileName,
} from './render3d'

describe('render3d: математика', () => {
  it('нормализует кватернионы и вращает вектор', () => {
    const halfTurn = quatFromAxisAngle([0, 1, 0], Math.PI)
    expect(quatNormalize(halfTurn)).toEqual(halfTurn)
    const rotated = quatRotateVec3(halfTurn, [1, 0, 0])
    expect(rotated[0]).toBeCloseTo(-1)
    expect(rotated[1]).toBeCloseTo(0)
    expect(rotated[2]).toBeCloseTo(0)
  })

  it('умножает кватернионы и сохраняет длину', () => {
    const a = quatFromAxisAngle([0, 1, 0], 0.5)
    const b = quatFromAxisAngle([1, 0, 0], 0.25)
    const result = quatNormalize(quatMultiply(a, b))
    const length = Math.hypot(result[0], result[1], result[2], result[3])
    expect(length).toBeCloseTo(1)
  })

  it('считает векторное произведение', () => {
    expect(crossVec3([1, 0, 0], [0, 1, 0])).toEqual([0, 0, 1])
  })

  it('нормализует слайдеры и углы', () => {
    expect(clamp(0, 1, 2)).toBe(1)
    expect(normalizeAngle360(-10)).toBe(350)
    expect(normalizeAngle360(725)).toBe(5)
    expect(normalizeSliderValue('light_yaw', -10)).toBe(350)
    expect(normalizeSliderValue('light_pitch', 100)).toBe(90)
  })

  it('нормализует имя STL для терминала', () => {
    const sanitized = sanitizeFileName('Деталь №1.stl')
    expect(sanitized).toMatch(/^[A-Za-z0-9._-]+$/)
    expect(sanitized.endsWith('.stl')).toBe(true)
    expect(sanitizeFileName('')).toBe('model.stl')
    expect(sanitizeFileName(`${'a'.repeat(40)}.stl`)).toHaveLength(28)
  })
})

function createContext(cursors?: string[]): AppContext {
  return {
    terminal: {} as HTMLPreElement,
    programs: [],
    compact: false,
    contentOffsetCols: 0,
    contentOffsetRows: 0,
    viewportCols: 120,
    viewportRows: 44,
    charAspect: 0.5,
    measureSpan: null,
    setActiveProgram() {},
    openProgram() {},
    leaveProgram() {},
    returnToMenu() {},
    resetData() {},
    persistProgramState() {},
    persistUiState() {},
    persistConsoleSettings() {},
    getConsoleColors: () => ({ text: '#ffffff', background: '#000000' }),
    applyConsoleColors() {},
    requestStlFile() {},
    setCursor(cursor) {
      cursors?.push(cursor)
    },
  }
}

describe('render3d: вид рендера', () => {
  it('фигура отдаётся как TextScreen: только символы, без стилей', () => {
    const program = createRender3DProgram()
    const state = program.createState()
    state.mode = 'render'
    state.currentFigureId = 'sphere'
    const screen = program.render?.(state, createContext())
    expect(screen?.kind).toBe('text')
    if (!screen || screen.kind !== 'text') return
    expect(screen.lines.length).toBeGreaterThan(0)
    expect(screen.lines.join('\n')).toMatch(/[.:*#@]/)
  })

  it('показывает grab при вращении и панорамировании, затем возвращает default', () => {
    const program = createRender3DProgram()
    const state = program.createState()
    state.mode = 'render'
    state.currentFigureId = 'sphere'
    const cursors: string[] = []
    const ctx = createContext(cursors)
    const rect = { left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100 }
    const baseEvent = {
      clientX: 50,
      clientY: 50,
      currentTarget: { getBoundingClientRect: () => rect },
      preventDefault() {},
    }

    program.onPointerDown?.(state, ctx, { ...baseEvent, button: DRAG_BUTTON.ROTATE })
    expect(cursors[cursors.length - 1]).toBe('grab')
    program.onPointerUp?.(state, ctx, { ...baseEvent, button: DRAG_BUTTON.ROTATE })
    expect(cursors[cursors.length - 1]).toBe('default')

    program.onPointerDown?.(state, ctx, { ...baseEvent, button: DRAG_BUTTON.PAN_MIDDLE })
    expect(cursors[cursors.length - 1]).toBe('grab')
    program.onPointerUp?.(state, ctx, { ...baseEvent, button: DRAG_BUTTON.PAN_MIDDLE })
    expect(cursors[cursors.length - 1]).toBe('default')
  })

  it('загруженный STL открывает фигуру с моделью', () => {
    const program = createRender3DProgram()
    const state = program.createState()
    const ctx = createContext()
    program.importMesh?.(state, ctx, {
      ok: true,
      model: {
        fileName: 'triangle.stl',
        vertices: [
          [-0.6, -0.6, 0],
          [0.6, -0.6, 0],
          [0, 0.6, 0],
        ],
        normals: [
          [0, 0, 1],
          [0, 0, 1],
          [0, 0, 1],
        ],
        faces: [[0, 1, 2]],
        triangles: 1,
      },
    })
    expect(state.mode).toBe('render')
    expect(state.currentFigureId).toBe('stl')
    expect(state.importError).toBeNull()
    const screen = program.render?.(state, ctx)
    if (!screen || screen.kind !== 'text') throw new Error('ожидался TextScreen')
    const text = screen.lines.join('\n')
    expect(text).toContain('ENTER - Load STL')
    expect(/[*=#@]/.test(text)).toBe(true)
  })

  it('ошибка импорта возвращает в меню с текстом', () => {
    const program = createRender3DProgram()
    const state = program.createState()
    const ctx = createContext()
    program.importMesh?.(state, ctx, { ok: false, error: 'NOT A VALID STL FILE' })
    expect(state.mode).toBe('menu')
    expect(state.importError).toBe('NOT A VALID STL FILE')
    const screen = program.render?.(state, ctx)
    if (!screen || screen.kind !== 'grid') throw new Error('ожидался GridScreen')
    const text = screen.rows
      .map((row) => row.segments.map((segment) => segment.text).join(''))
      .join('\n')
    expect(text).toContain('NOT A VALID STL FILE')
  })
})
