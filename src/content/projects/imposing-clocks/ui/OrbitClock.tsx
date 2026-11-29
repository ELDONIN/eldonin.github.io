'use client'

import { useRef, useState } from 'react'
import { useActive } from '@/shared/lib/host/useActive'
import { useAnimationFrame } from '@/shared/lib/host/useAnimationFrame'
import { useNow } from '@/shared/lib/host/useNow'
import { CLOCK_GEOMETRY } from '../lib/geometry'
import { getCurrentTimeParts } from '../lib/time'
import { s } from './classes'

function Badge({
  degrees,
  orbitRadius,
  badgeRadius,
  text,
}: {
  degrees: number
  orbitRadius: number
  badgeRadius: number
  text: string
}) {
  const badgeY = CLOCK_GEOMETRY.center - orbitRadius
  return (
    <g
      transform={`rotate(${String(degrees)} ${String(CLOCK_GEOMETRY.center)} ${String(CLOCK_GEOMETRY.center)})`}
    >
      <g transform={`translate(${String(CLOCK_GEOMETRY.center)} ${String(badgeY)})`}>
        <circle className={s('combined-badge-circle')} r={badgeRadius} />
        <g transform={`rotate(${String(-degrees)} 0 0)`}>
          <text className={s('combined-badge-text')}>{text}</text>
        </g>
      </g>
    </g>
  )
}

export function OrbitClock() {
  const rootRef = useRef<HTMLDivElement>(null)
  const active = useActive(rootRef)
  const fallbackNow = useNow(1000, !active)
  const [animatedNow, setAnimatedNow] = useState(() => new Date())

  useAnimationFrame(() => {
    setAnimatedNow(new Date())
  }, active)

  const now = active ? animatedNow : fallbackNow
  const { now: current, seconds, minutes, hours24 } = getCurrentTimeParts(now)

  return (
    <div className={s('clock-wrapper')} ref={rootRef}>
      <div className={s('combined-clock')}>
        <svg
          className={s('combined-clock-svg')}
          viewBox={`0 0 ${String(CLOCK_GEOMETRY.size)} ${String(CLOCK_GEOMETRY.size)}`}
          aria-hidden="true"
        >
          <circle
            className={s('combined-clock-dial')}
            cx={CLOCK_GEOMETRY.center}
            cy={CLOCK_GEOMETRY.center}
            r={CLOCK_GEOMETRY.classicOuterRadius}
          />
          {[
            CLOCK_GEOMETRY.combinedHourRadius,
            CLOCK_GEOMETRY.combinedMinuteRadius,
            CLOCK_GEOMETRY.combinedSecondRadius,
          ].map((radius) => (
            <circle
              key={radius}
              className={s('combined-orbit')}
              cx={CLOCK_GEOMETRY.center}
              cy={CLOCK_GEOMETRY.center}
              r={radius}
            />
          ))}
          <Badge
            degrees={(hours24 / 24) * 360}
            orbitRadius={CLOCK_GEOMETRY.combinedHourRadius}
            badgeRadius={CLOCK_GEOMETRY.combinedHourBadgeRadius}
            text={String(current.getHours())}
          />
          <Badge
            degrees={(minutes / 60) * 360}
            orbitRadius={CLOCK_GEOMETRY.combinedMinuteRadius}
            badgeRadius={CLOCK_GEOMETRY.combinedMinuteBadgeRadius}
            text={String(current.getMinutes()).padStart(2, '0')}
          />
          <Badge
            degrees={(seconds / 60) * 360}
            orbitRadius={CLOCK_GEOMETRY.combinedSecondRadius}
            badgeRadius={CLOCK_GEOMETRY.combinedSecondBadgeRadius}
            text={String(current.getSeconds()).padStart(2, '0')}
          />
        </svg>
      </div>
    </div>
  )
}
