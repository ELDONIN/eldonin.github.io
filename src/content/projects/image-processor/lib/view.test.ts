import { describe, expect, it } from 'vitest'
import { clampView, fitScale, INITIAL_VIEW, MAX_ZOOM, MIN_ZOOM, panBy, zoomAtPoint } from './view'

const stage = { width: 200, height: 200 }
const image = { width: 100, height: 100 }

describe('fitScale', () => {
  it('вписывает изображение в сцену', () => {
    expect(fitScale(200, 100, 100, 100)).toBe(1)
    expect(fitScale(50, 50, 100, 100)).toBe(0.5)
    expect(fitScale(0, 10, 100, 100)).toBe(1)
  })
})

describe('clampView', () => {
  it('в режиме Fit не оставляет панорамы', () => {
    expect(clampView({ zoom: 1, panX: 50, panY: -50 }, stage, image)).toEqual(INITIAL_VIEW)
  })

  it('зажимает зум в допустимый диапазон', () => {
    expect(clampView({ zoom: 0.1, panX: 0, panY: 0 }, stage, image).zoom).toBe(MIN_ZOOM)
    expect(clampView({ zoom: 1000, panX: 0, panY: 0 }, stage, image).zoom).toBe(MAX_ZOOM)
  })

  it('ограничивает панораму краями увеличенного изображения', () => {
    expect(panBy({ zoom: 2, panX: 0, panY: 0 }, 1000, -1000, stage, image)).toEqual({
      zoom: 2,
      panX: 100,
      panY: -100,
    })
  })
})

describe('zoomAtPoint', () => {
  it('держит точку под курсором при зуме', () => {
    const next = zoomAtPoint(INITIAL_VIEW, 2, { x: 100, y: 150 }, stage, image)
    expect(next.zoom).toBe(2)
    expect(next.panY).toBe(-50)
    expect(next.panX).toBe(0)
  })

  it('на пределе зума не меняет вид', () => {
    const view = { zoom: MAX_ZOOM, panX: 0, panY: 0 }
    expect(zoomAtPoint(view, 2, { x: 0, y: 0 }, stage, image)).toEqual(view)
  })
})
