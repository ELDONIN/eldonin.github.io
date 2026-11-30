'use client'

import { useId, useMemo, useRef } from 'react'
import { cx } from '@/shared/lib/cx'
import { useElementSize } from '@/shared/lib/host/useElementSize'
import { stateAt, type RoadProfile } from '../lib/road'
import { groundPath, pathFromPoints } from './svg'
import styles from '../index.module.css'

interface RoadSceneProps {
  readonly profile: RoadProfile
  /** Угол качения: колесо поворачивается на фазу, дорога прокручивается. */
  readonly phase: number
}

/** Копии периода дороги слева и справа: прокрутка остаётся бесшовной. */
const ROAD_COPIES = [-1, 0, 1] as const
/** Копии периода гарантированно покрывают |x| ≤ periodX. */
const ROAD_SPAN = 0.98

export function RoadScene({ profile, phase }: RoadSceneProps) {
  const titleId = useId()
  const descId = useId()
  const wrapRef = useRef<HTMLDivElement>(null)
  const size = useElementSize(wrapRef)

  const { points, periodX, rim, rimHeight, rimReach, axleHeight, metrics } = profile
  const state = stateAt(profile, phase)

  const pad = Math.max(rimHeight * 0.18, 0.08)
  const top = axleHeight + rimHeight + pad
  const viewHeight = top + pad
  // Ширина сцены следует за пропорциями контейнера: чем шире окно, тем больше дороги.
  const aspect = size.width > 0 && size.height > 0 ? size.width / size.height : 2
  const contentHalf = Math.max(rimReach * 1.7, top * 0.85)
  const halfWidth = Math.max(contentHalf, Math.min((viewHeight * aspect) / 2, periodX * ROAD_SPAN))
  const viewBox = [
    (-halfWidth).toFixed(3),
    (-top).toFixed(3),
    (halfWidth * 2).toFixed(3),
    viewHeight.toFixed(3),
  ].join(' ')

  const roadPath = useMemo(() => pathFromPoints(points, false), [points])
  const ground = useMemo(() => groundPath(points, -pad), [points, pad])
  const rimPath = useMemo(() => pathFromPoints(rim, true), [rim])
  const rimClass = cx(styles.rim, !metrics.rideable && styles.rimBad)

  const scroll = -state.advance
  const degrees = (phase * 180) / Math.PI
  const contactY = axleHeight - state.contactHeight
  const hubRadius = Math.max(rimHeight * 0.022, 0.012)
  const contactRadius = Math.max(rimHeight * 0.026, 0.014)

  return (
    <div className={styles.sceneWrap} ref={wrapRef}>
      <svg
        className={styles.scene}
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        lang="en"
        aria-labelledby={titleId}
        aria-describedby={descId}
      >
        <title id={titleId}>Wheel and the road built for it</title>
        <desc id={descId}>
          {metrics.rideable
            ? `The wheel touches the road directly under its axle and the axle stays level. Waves per turn: ${String(metrics.waves)}.`
            : 'The wheel cuts into the road: no such road exists for this geometry.'}
        </desc>

        {/* Внутри группы — математические координаты (y вверх). */}
        <g transform="scale(1 -1)">
          <g transform={`translate(${scroll.toFixed(4)} 0)`}>
            {ROAD_COPIES.map((copy) => (
              <g key={copy} transform={`translate(${(copy * periodX).toFixed(4)} 0)`}>
                <path className={styles.ground} d={ground} />
                <path className={styles.surface} d={roadPath} />
              </g>
            ))}
          </g>

          <line
            className={styles.axleLine}
            x1={-halfWidth}
            x2={halfWidth}
            y1={axleHeight}
            y2={axleHeight}
          />

          <g transform={`translate(0 ${axleHeight.toFixed(4)}) rotate(${(-degrees).toFixed(2)})`}>
            <path className={rimClass} d={rimPath} />
            <circle className={styles.hub} r={hubRadius} />
          </g>

          <line className={styles.gauge} x1={0} y1={axleHeight} x2={0} y2={contactY} />
          <circle className={styles.contact} cx={0} cy={contactY} r={contactRadius} />
        </g>
      </svg>
    </div>
  )
}
