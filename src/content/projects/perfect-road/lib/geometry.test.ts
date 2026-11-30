import { describe, expect, it } from 'vitest'
import { buildRoad, roadYAt, stateAt, type RoadProfile } from './road'
import {
  CUSTOM_SPOKES,
  MAX_SPOKE,
  MIN_SPOKE,
  NOMINAL_RADIUS,
  TAU,
  customShape,
  outline,
  perimeter,
  polygonShape,
  radialDistance,
  superellipseShape,
  withSpoke,
  type WheelShape,
} from './wheel'

/** Квадрат со стороной 1: описанная окружность R = 1/√2. */
const SQUARE_RADIUS = 0.5 / Math.sin(Math.PI / 4)
const SQUARE_SIDE = 1

/** Радиус описанной окружности правильного N-угольника со стороной 1. */
function polygonRadius(sides: number): number {
  return 0.5 / Math.sin(Math.PI / sides)
}

const SHAPES: readonly WheelShape[] = [
  superellipseShape(2, 1),
  superellipseShape(2, 0.6),
  superellipseShape(4, 1),
  polygonShape(4),
  polygonShape(5),
  polygonShape(6),
  polygonShape(8),
]

describe('геометрия колеса', () => {
  it('контур лежит на радиус-функции ρ(θ)', () => {
    for (const shape of SHAPES) {
      for (const point of outline(shape, 37)) {
        const angle = Math.atan2(point.y, point.x)
        expect(Math.hypot(point.x, point.y)).toBeCloseTo(radialDistance(shape, angle), 12)
      }
    }
  })

  it('периметр N-угольника равен N · сторона', () => {
    for (const sides of [3, 4, 5, 6, 8, 12]) {
      expect(perimeter(polygonShape(sides, polygonRadius(sides)))).toBeCloseTo(sides, 9)
    }
  })

  it('периметр круга равен 2πR', () => {
    expect(perimeter(superellipseShape(2, 1))).toBeCloseTo(TAU, 3)
  })
})

describe('кастомная форма', () => {
  const SPOKES = [1.2, 0.9, 1.3, 0.7, 1.1, 0.8, 1.4, 0.6] as const
  const shape = customShape(SPOKES)

  it('в узлах ρ равна спице', () => {
    for (const [index, spoke] of SPOKES.entries()) {
      expect(radialDistance(shape, (index / SPOKES.length) * TAU)).toBeCloseTo(spoke, 6)
    }
  })

  it('ρ периодична и остаётся в границах спицы', () => {
    for (let step = 0; step < 64; step += 1) {
      const angle = (step / 64) * TAU
      const value = radialDistance(shape, angle)
      expect(value).toBeCloseTo(radialDistance(shape, angle + TAU), 9)
      expect(value).toBeGreaterThanOrEqual(MIN_SPOKE - 1e-9)
      expect(value).toBeLessThanOrEqual(MAX_SPOKE + 1e-9)
    }
  })

  it('интерполяция непрерывна: между соседними углами нет скачков', () => {
    let maxJump = 0
    let previous = radialDistance(shape, 0)
    for (let step = 1; step <= 2000; step += 1) {
      const value = radialDistance(shape, (step / 2000) * TAU)
      maxJump = Math.max(maxJump, Math.abs(value - previous))
      previous = value
    }
    expect(maxJump).toBeLessThan(0.03)
  })

  it('чередующиеся спицы дают четыре волны дороги', () => {
    const road = buildRoad(customShape([1.2, 0.9, 1.2, 0.9, 1.2, 0.9, 1.2, 0.9]))
    expect(road.metrics.waves).toBe(4)
    expect(road.metrics.amplitude).toBeGreaterThan(0.1)
    expect(Number.isFinite(road.metrics.clearance)).toBe(true)
  })

  it('withSpoke меняет одну спицу и зажимает значение', () => {
    const next = withSpoke(shape, 2, 99)
    expect(next.spokes[2]).toBe(MAX_SPOKE)
    expect(next.spokes[0]).toBe(SPOKES[0])
    expect(withSpoke(shape, 2, -1).spokes[2]).toBe(MIN_SPOKE)
  })

  it('customShape достраивает список до восьми спиц', () => {
    const built = customShape([1.1, 2])
    expect(built.spokes).toHaveLength(CUSTOM_SPOKES)
    expect(built.spokes[1]).toBe(MAX_SPOKE)
    expect(built.spokes[2]).toBe(NOMINAL_RADIUS)
  })
})

describe('дорога для колеса', () => {
  it('круг даёт прямую дорогу', () => {
    const road = buildRoad(superellipseShape(2, 1))
    expect(road.metrics.amplitude).toBeLessThan(1e-9)
    expect(road.metrics.maxSlope).toBeLessThan(1e-9)
    expect(road.metrics.waves).toBe(0)
    expect(road.metrics.periodX).toBeCloseTo(TAU, 6)
    expect(road.metrics.rideable).toBe(true)
  })

  it('у круглого колеса высота оси постоянна', () => {
    const road = buildRoad(superellipseShape(2, 1))
    for (const phase of [0.5, 2, 4, 6.1]) {
      expect(stateAt(road, phase).contactHeight).toBeCloseTo(1, 6)
    }
  })

  it('квадрат даёт инвертированную катеноиду y = H − (a/2)·cosh(2x/a)', () => {
    const road = buildRoad(polygonShape(4, SQUARE_RADIUS), { samples: 4000 })
    const half = (SQUARE_SIDE / 2) * Math.acosh(Math.SQRT2)

    expect(road.metrics.amplitude).toBeCloseTo((SQUARE_SIDE / 2) * (Math.SQRT2 - 1), 4)
    expect(road.metrics.maxSlope).toBeCloseTo(1, 2)
    expect(road.metrics.waves).toBe(4)

    let maxError = 0
    for (const point of road.points) {
      const x = point.x > road.periodX / 2 ? point.x - road.periodX : point.x
      if (Math.abs(x) > half - 0.02) continue
      const predicted = road.axleHeight - (SQUARE_SIDE / 2) * Math.cosh((2 * x) / SQUARE_SIDE)
      maxError = Math.max(maxError, Math.abs(point.y - predicted))
    }
    expect(maxError).toBeLessThan(1e-3)
  })

  it('N-угольник: перепад R(1 − cos(π/N)), уклон tan(π/N), N волн', () => {
    for (const sides of [3, 4, 5, 6, 8]) {
      const radius = polygonRadius(sides)
      const road = buildRoad(polygonShape(sides, radius), { samples: 2000 })

      expect(road.metrics.amplitude).toBeCloseTo(radius * (1 - Math.cos(Math.PI / sides)), 3)
      expect(road.metrics.maxSlope).toBeCloseTo(Math.tan(Math.PI / sides), 9)
      expect(road.metrics.waves).toBe(sides)

      const apothem = radius * Math.cos(Math.PI / sides)
      const expected = sides * apothem * 2 * Math.log(Math.tan(Math.PI / 4 + Math.PI / (2 * sides)))
      expect(road.metrics.periodX).toBeCloseTo(expected, 2)
    }
  })

  it('дорога периодична с шагом periodX / waves', () => {
    const road = buildRoad(polygonShape(5), { samples: 2000 })
    const step = road.metrics.waveLength
    for (const x of [0.3, 1.1, 2.4, 3.7, 5.2]) {
      expect(roadYAt(road, x + step)).toBeCloseTo(roadYAt(road, x), 3)
    }
  })

  it('длина дороги за оборот равна периметру обода', () => {
    for (const shape of [polygonShape(4), superellipseShape(4, 1), superellipseShape(2, 0.6)]) {
      const road = buildRoad(shape, { samples: 4000 })
      let length = 0
      for (let index = 1; index < road.points.length; index += 1) {
        const previous = road.points[index - 1]
        const current = road.points[index]
        if (!previous || !current) continue
        length += Math.hypot(current.x - previous.x, current.y - previous.y)
      }
      expect(length).toBeCloseTo(road.metrics.wheelPerimeter, 2)
    }
  })

  /**
   * Проверяет контракт отрисовки: сцена кладёт содержимое в `scale(1, -1)` и рисует
   * математические координаты, поэтому колесо поворачивается на −ψ вокруг оси (0, H),
   * а точка контакта попадает ровно на дорогу под осью.
   */
  function expectContactOnRoad(road: RoadProfile, phases: readonly number[]): void {
    for (const phase of phases) {
      const state = stateAt(road, phase)
      const angle = Math.atan2(-Math.cos(phase), Math.sin(phase))
      const radius = radialDistance(road.shape, angle)
      const cos = Math.cos(phase)
      const sin = Math.sin(phase)

      const bodyX = radius * Math.cos(angle)
      const bodyY = radius * Math.sin(angle)
      const sceneX = bodyX * cos + bodyY * sin
      const sceneY = road.axleHeight - bodyX * sin + bodyY * cos
      const contactY = road.axleHeight - state.contactHeight

      expect(sceneX).toBeCloseTo(0, 9)
      // Точное ρ против ломаной дороги: расхождение — только линейная интерполяция.
      expect(sceneY).toBeCloseTo(contactY, 5)
      expect(roadYAt(road, state.advance)).toBeCloseTo(contactY, 9)
    }
  }

  it('сцена: колесо касается дороги ровно под осью', () => {
    expectContactOnRoad(buildRoad(polygonShape(5), { samples: 1440 }), [0.3, 1.2, 2.5, 4.1, 5.6])
  })

  it('сцена: несимметричная кастомная форма тоже касается дороги под осью', () => {
    const asymmetric = customShape([1.3, 0.7, 1.1, 0.8, 1.4, 0.6, 1.0, 0.9])
    expectContactOnRoad(buildRoad(asymmetric, { samples: 1440 }), [0.2, 1.9, 3.4, 5.1])
  })

  it('контакт всегда на поверхности дороги, ось не меняет высоту', () => {
    const road = buildRoad(polygonShape(4))
    for (const phase of [0, 0.4, 1.7, 3.2, 5.5]) {
      const state = stateAt(road, phase)
      expect(roadYAt(road, state.advance)).toBeCloseTo(road.axleHeight - state.contactHeight, 9)
      expect(state.contactHeight).toBeGreaterThanOrEqual(
        road.axleHeight - road.metrics.amplitude - 1e-9,
      )
      expect(state.contactHeight).toBeLessThanOrEqual(road.axleHeight + 1e-9)
    }
  })

  it('круг, квадрат, пятиугольник, шестиугольник, эллипс и суперэллипс — дорога валидна', () => {
    for (const shape of SHAPES) {
      const road = buildRoad(shape)
      expect(road.metrics.clearance, `shape ${shape.kind}`).toBeGreaterThan(-2e-3)
      expect(road.metrics.rideable, `shape ${shape.kind}`).toBe(true)
    }
  })

  it('треугольное колесо прорезает дорогу — вердикт отрицательный', () => {
    const road = buildRoad(polygonShape(3))
    expect(road.metrics.clearance).toBeLessThan(-1e-2)
    expect(road.metrics.rideable).toBe(false)

    // Вердикт не зависит от сетки проверки зазора.
    const dense = buildRoad(polygonShape(3), {
      clearancePhaseSamples: 720,
      clearanceRimSamples: 240,
    })
    expect(dense.metrics.clearance).toBeLessThan(-1e-2)
    expect(dense.metrics.rideable).toBe(false)
  })

  it('метрики сходятся при сгущении сетки', () => {
    const coarse = buildRoad(polygonShape(4), { samples: 720 })
    const fine = buildRoad(polygonShape(4), { samples: 2880 })

    expect(coarse.metrics.amplitude).toBeCloseTo(fine.metrics.amplitude, 6)
    expect(coarse.metrics.periodX).toBeCloseTo(fine.metrics.periodX, 3)
    expect(coarse.metrics.clearance).toBeCloseTo(fine.metrics.clearance, 3)

    const smooth = superellipseShape(4, 1)
    expect(buildRoad(smooth, { samples: 720 }).metrics.maxSlope).toBeCloseTo(
      buildRoad(smooth, { samples: 2880 }).metrics.maxSlope,
      2,
    )
  })
})
