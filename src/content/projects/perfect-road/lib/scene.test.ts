import { describe, expect, it } from 'vitest'
import { buildRoad, type RoadProfile } from './road'
import { ROAD_SPAN, sceneFrame, type SceneFrame } from './scene'
import { polygonShape } from './wheel'

/** Стартовое колесо проекта: квадрат. */
const ROAD: RoadProfile = buildRoad(polygonShape(4))

/** Поля вокруг колеса и дороги — те же, что в `sceneFrame`. */
function padOf(road: RoadProfile): number {
  return Math.max(road.rimHeight * 0.18, 0.08)
}

/** Верх содержимого сцены: колесо плюс поле. */
function contentTopOf(road: RoadProfile): number {
  return road.axleHeight + road.rimHeight + padOf(road)
}

/** Размер вида из строки `viewBox`; NaN при нехватке чисел — тест упадёт явно. */
function viewBoxSize(frame: SceneFrame): { width: number; height: number } {
  const [, , width = Number.NaN, height = Number.NaN] = frame.viewBox.split(' ').map(Number)
  return { width, height }
}

describe('рамка сцены', () => {
  it('низ вида совпадает с глубиной земли', () => {
    const sizes = [
      [1600, 500],
      [900, 600],
      [400, 600],
      [375, 640],
    ] as const

    for (const [width, height] of sizes) {
      const frame = sceneFrame(ROAD, width, height)
      expect(frame.viewHeight).toBeCloseTo(frame.viewTop + frame.bottom, 9)
    }
  })

  it('узкий высокий контейнер: сцена по центру, земля до нижнего края', () => {
    const frame = sceneFrame(ROAD, 375, 640)
    const box = viewBoxSize(frame)

    // viewBox вписывается в контейнер без пустых полос.
    expect(box.width / box.height).toBeCloseTo(375 / 640, 2)
    const pad = padOf(ROAD)
    // Лишнее место поделено поровну: «небо» сверху и земля снизу.
    expect(frame.viewTop - contentTopOf(ROAD)).toBeCloseTo(frame.bottom - pad, 6)
    expect(frame.bottom).toBeGreaterThan(pad)
  })

  it('широкий контейнер: ширина упирается в период, земля не растёт', () => {
    const frame = sceneFrame(ROAD, 2000, 400)

    expect(frame.halfWidth).toBeCloseTo(ROAD.periodX * ROAD_SPAN, 9)
    expect(frame.bottom).toBeCloseTo(padOf(ROAD), 9)
  })

  it('до первого измерения контейнера рамка остаётся конечной', () => {
    const frame = sceneFrame(ROAD, 0, 0)
    const numbers = frame.viewBox.split(' ').map(Number)

    expect(numbers).toHaveLength(4)
    for (const value of numbers) expect(Number.isFinite(value)).toBe(true)
    expect(frame.halfWidth).toBeGreaterThan(0)
    expect(frame.bottom).toBeCloseTo(padOf(ROAD), 9)
  })
})
