/**
 * Рамка SVG-сцены: `viewBox` под пропорции контейнера.
 *
 * Содержимое сцены живёт в математических координатах (y вверх), а низ вида —
 * это глубина земли: `groundPath` тянется до `y = −bottom`, поэтому заливка
 * доходит до нижнего края даже в узком и высоком контейнере.
 */

import type { RoadProfile } from './road'

/** Копии периода гарантированно покрывают |x| ≤ periodX. */
export const ROAD_SPAN = 0.98

export interface SceneFrame {
  readonly halfWidth: number
  /** Верхняя граница вида в математических координатах. */
  readonly viewTop: number
  readonly viewHeight: number
  /** Глубина земли: заливка тянется до `y = −bottom` (низ вида). */
  readonly bottom: number
  readonly viewBox: string
}

/** Всё, что нужно рамке от профиля дороги. */
type FrameSource = Pick<RoadProfile, 'axleHeight' | 'rimHeight' | 'rimReach' | 'periodX'>

/**
 * Рамка сцены. Ширина следует за пропорциями контейнера: чем шире окно, тем
 * больше дороги, но не больше одного периода. Если контейнер уже́ по пропорциям,
 * высота вида растёт, а лишнее место делится поровну: сверху — «небо», снизу —
 * земля до нижнего края. Масштаб содержимого при этом не меняется: его задаёт
 * ширина, поэтому колесо не уменьшается.
 */
export function sceneFrame(source: FrameSource, width: number, height: number): SceneFrame {
  const pad = Math.max(source.rimHeight * 0.18, 0.08)
  const contentTop = source.axleHeight + source.rimHeight + pad
  const contentHeight = contentTop + pad
  // До первого измерения контейнера пропорции неизвестны — берём широкий кадр.
  const aspect = width > 0 && height > 0 ? width / height : 2
  const contentHalf = Math.max(source.rimReach * 1.7, contentTop * 0.85)
  const halfWidth = Math.max(
    contentHalf,
    Math.min((contentHeight * aspect) / 2, source.periodX * ROAD_SPAN),
  )

  const viewHeight = Math.max(contentHeight, (halfWidth * 2) / aspect)
  const extra = (viewHeight - contentHeight) / 2
  const viewTop = contentTop + extra
  const bottom = pad + extra

  return {
    halfWidth,
    viewTop,
    viewHeight,
    bottom,
    viewBox: [
      (-halfWidth).toFixed(3),
      (-viewTop).toFixed(3),
      (halfWidth * 2).toFixed(3),
      viewHeight.toFixed(3),
    ].join(' '),
  }
}
