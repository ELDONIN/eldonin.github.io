'use client'

import { useRef, useState } from 'react'
import { useActive } from '@/shared/lib/host/useActive'
import { useAnimationFrame } from '@/shared/lib/host/useAnimationFrame'
import { useNow } from '@/shared/lib/host/useNow'
import { CLOCK_GEOMETRY, ROMAN_HOURS } from '../lib/geometry'
import {
  getCircleAngle,
  getCurrentTimeParts,
  getRetrogradeAngle,
  polarToCartesian,
} from '../lib/time'
import { s } from './classes'

const VALUES = Array.from({ length: 61 }, (_, index) => index)

interface Display {
  seconds: number
  minutes: number
}

export function RetrogradeClock() {
  const rootRef = useRef<HTMLDivElement>(null)
  const active = useActive(rootRef)
  const now = useNow(1000)
  const [display, setDisplay] = useState<Display>(() => {
    const parts = getCurrentTimeParts()
    return { seconds: parts.seconds, minutes: parts.minutes }
  })
  const last = useRef({
    seconds: null as number | null,
    minutes: null as number | null,
    secondReturn: null as number | null,
    minuteReturn: null as number | null,
  })

  useAnimationFrame((time) => {
    const parts = getCurrentTimeParts()
    let seconds = parts.seconds
    let minutes = parts.minutes
    const state = last.current

    if (state.seconds !== null && seconds < state.seconds) state.secondReturn = time
    if (state.minutes !== null && minutes < state.minutes) state.minuteReturn = time
    state.seconds = parts.seconds
    state.minutes = parts.minutes

    if (state.secondReturn !== null) {
      const progress = Math.min(
        1,
        (time - state.secondReturn) / CLOCK_GEOMETRY.retrogradeReturnDuration,
      )
      seconds = 60 * (1 - progress)
      if (progress >= 1) {
        state.secondReturn = null
        seconds = parts.seconds
      }
    }

    if (state.minuteReturn !== null) {
      const progress = Math.min(
        1,
        (time - state.minuteReturn) / CLOCK_GEOMETRY.retrogradeReturnDuration,
      )
      minutes = 60 * (1 - progress)
      if (progress >= 1) {
        state.minuteReturn = null
        minutes = parts.minutes
      }
    }

    setDisplay((previous) =>
      previous.seconds === seconds && previous.minutes === minutes
        ? previous
        : { seconds, minutes },
    )
  }, active)

  const fallback = getCurrentTimeParts(now)
  const seconds = active ? display.seconds : fallback.seconds
  const minutes = active ? display.minutes : fallback.minutes
  const hours12 = fallback.hours12

  const minutePoint = polarToCartesian(
    CLOCK_GEOMETRY.retrogradeHandLengthMinute,
    getRetrogradeAngle(minutes),
  )
  const secondPoint = polarToCartesian(
    CLOCK_GEOMETRY.retrogradeHandLengthSecond,
    getRetrogradeAngle(seconds),
  )
  const hourPoint = polarToCartesian(
    CLOCK_GEOMETRY.retrogradeHourHandLength,
    getCircleAngle(hours12, 12),
    CLOCK_GEOMETRY.center,
    CLOCK_GEOMETRY.retrogradeSubdialCenterY,
  )

  return (
    <div className={s('clock-wrapper')} ref={rootRef}>
      <div className={s('retrograde-clock')}>
        <svg
          className={s('retrograde-clock-svg')}
          viewBox={`0 0 ${String(CLOCK_GEOMETRY.size)} ${String(CLOCK_GEOMETRY.size)}`}
          aria-hidden="true"
        >
          <circle
            className={s('retrograde-dial')}
            cx={CLOCK_GEOMETRY.center}
            cy={CLOCK_GEOMETRY.center}
            r={CLOCK_GEOMETRY.retrogradeOuterRadius}
          />
          <RetrogradeArc />
          <RetrogradeScale />
          <line
            className={`${s('retrograde-hand')} ${s('retrograde-hand--minute')}`}
            x1={CLOCK_GEOMETRY.center}
            y1={CLOCK_GEOMETRY.center}
            x2={minutePoint.x}
            y2={minutePoint.y}
          />
          <line
            className={`${s('retrograde-hand')} ${s('retrograde-hand--second')}`}
            x1={CLOCK_GEOMETRY.center}
            y1={CLOCK_GEOMETRY.center}
            x2={secondPoint.x}
            y2={secondPoint.y}
          />
          <circle
            className={s('retrograde-center-dot')}
            cx={CLOCK_GEOMETRY.center}
            cy={CLOCK_GEOMETRY.center}
            r={CLOCK_GEOMETRY.retrogradeCenterDotRadius}
          />
          <RetrogradeSubdial hourPoint={hourPoint} />
        </svg>
      </div>
    </div>
  )
}

function RetrogradeArc() {
  const start = polarToCartesian(CLOCK_GEOMETRY.retrogradeArcRadius, Math.PI)
  const end = polarToCartesian(CLOCK_GEOMETRY.retrogradeArcRadius, Math.PI * 2)
  return (
    <path
      className={s('retrograde-arc')}
      d={`M ${String(start.x)} ${String(start.y)} A ${String(CLOCK_GEOMETRY.retrogradeArcRadius)} ${String(CLOCK_GEOMETRY.retrogradeArcRadius)} 0 0 1 ${String(end.x)} ${String(end.y)}`}
    />
  )
}

function RetrogradeScale() {
  return (
    <g>
      {VALUES.map((value) => {
        const angle = getRetrogradeAngle(value)
        const major = value % 5 === 0
        const inner = polarToCartesian(
          major
            ? CLOCK_GEOMETRY.retrogradeMajorTickInnerRadius
            : CLOCK_GEOMETRY.retrogradeMinorTickInnerRadius,
          angle,
        )
        const outer = polarToCartesian(CLOCK_GEOMETRY.retrogradeArcRadius, angle)
        const label = polarToCartesian(CLOCK_GEOMETRY.retrogradeLabelRadius, angle)
        return (
          <g key={value}>
            <line
              x1={inner.x}
              y1={inner.y}
              x2={outer.x}
              y2={outer.y}
              className={
                major
                  ? `${s('retrograde-tick')} ${s('retrograde-tick--major')}`
                  : s('retrograde-tick')
              }
            />
            {major ? (
              <text x={label.x} y={label.y} className={s('retrograde-label')}>
                {String(value).padStart(2, '0')}
              </text>
            ) : null}
          </g>
        )
      })}
      <text x={CLOCK_GEOMETRY.center} y={108} className={s('retrograde-label-caption')}>
        MIN / SEC
      </text>
    </g>
  )
}

function RetrogradeSubdial({ hourPoint }: { hourPoint: { x: number; y: number } }) {
  return (
    <g>
      <circle
        cx={CLOCK_GEOMETRY.center}
        cy={CLOCK_GEOMETRY.retrogradeSubdialCenterY}
        r={CLOCK_GEOMETRY.retrogradeSubdialRadius}
        className={s('hour-subdial')}
      />
      {ROMAN_HOURS.map((label, index) => {
        const point = polarToCartesian(
          CLOCK_GEOMETRY.retrogradeSubdialLabelRadius,
          getCircleAngle(index, 12),
          CLOCK_GEOMETRY.center,
          CLOCK_GEOMETRY.retrogradeSubdialCenterY,
        )
        return (
          <text key={label} x={point.x} y={point.y} className={s('hour-subdial-label')}>
            {label}
          </text>
        )
      })}
      <line
        x1={CLOCK_GEOMETRY.center}
        y1={CLOCK_GEOMETRY.retrogradeSubdialCenterY}
        x2={hourPoint.x}
        y2={hourPoint.y}
        className={s('hour-subdial-hand')}
      />
      <circle
        cx={CLOCK_GEOMETRY.center}
        cy={CLOCK_GEOMETRY.retrogradeSubdialCenterY}
        r={CLOCK_GEOMETRY.retrogradeSubdialCenterDotRadius}
        className={s('hour-subdial-center-dot')}
      />
    </g>
  )
}
