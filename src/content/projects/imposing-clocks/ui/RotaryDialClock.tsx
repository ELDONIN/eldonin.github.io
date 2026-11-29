'use client'

import { useCallback, useEffect, useRef } from 'react'
import type { ReactNode, RefObject } from 'react'
import { useActive } from '@/shared/lib/host/useActive'
import { useAnimationFrame } from '@/shared/lib/host/useAnimationFrame'
import { CLOCK_GEOMETRY } from '../lib/geometry'
import { getCircleAngle, getCurrentTimeParts, polarToCartesian } from '../lib/time'
import { s } from './classes'

interface RingConfig {
  total: number
  step: number
  labelRadius: number
  tickInnerRadius: number
  tickOuterRadius: number
  minorTickInnerRadius?: number
  minorTickOuterRadius?: number
  fontSize: number
  className: string
  tickClassName: string
}

function RotaryRing({
  config,
  groupRef,
}: {
  config: RingConfig
  groupRef: RefObject<SVGGElement | null>
}) {
  const ticks: ReactNode[] = []
  for (let value = 0; value < config.total; value += 1) {
    if (
      value % config.step !== 0 &&
      config.minorTickInnerRadius !== undefined &&
      config.minorTickOuterRadius !== undefined
    ) {
      const angle = getCircleAngle(value, config.total)
      const inner = polarToCartesian(config.minorTickInnerRadius, angle)
      const outer = polarToCartesian(config.minorTickOuterRadius, angle)
      ticks.push(
        <line
          key={`minor-${String(value)}`}
          x1={inner.x}
          y1={inner.y}
          x2={outer.x}
          y2={outer.y}
          className={`${s('rotary-tick')} ${s('rotary-tick--minor')}`}
        />,
      )
    }
  }

  for (let value = 0; value < config.total; value += config.step) {
    const angle = getCircleAngle(value, config.total)
    const inner = polarToCartesian(config.tickInnerRadius, angle)
    const outer = polarToCartesian(config.tickOuterRadius, angle)
    const point = polarToCartesian(config.labelRadius, angle)
    const labelRotation = (value / config.total) * 360
    ticks.push(
      <line
        key={`tick-${String(value)}`}
        x1={inner.x}
        y1={inner.y}
        x2={outer.x}
        y2={outer.y}
        className={s(config.tickClassName)}
      />,
      <text
        key={`label-${String(value)}`}
        x={point.x}
        y={point.y}
        className={s(config.className)}
        style={{ fontSize: `${String(config.fontSize)}px` }}
        transform={`rotate(${String(labelRotation)} ${String(point.x)} ${String(point.y)})`}
      >
        {value}
      </text>,
    )
  }

  return <g ref={groupRef}>{ticks}</g>
}

const HOURS: RingConfig = {
  total: 24,
  step: 1,
  labelRadius: CLOCK_GEOMETRY.rotaryLabelHours,
  tickInnerRadius: CLOCK_GEOMETRY.rotaryTickInnerHours,
  tickOuterRadius: CLOCK_GEOMETRY.rotaryTickOuterHours,
  fontSize: CLOCK_GEOMETRY.rotaryFontHours,
  className: 'rotary-text rotary-text--hours',
  tickClassName: 'rotary-tick rotary-tick--hours',
}

const MINUTES: RingConfig = {
  total: 60,
  step: 5,
  labelRadius: CLOCK_GEOMETRY.rotaryLabelMinutes,
  minorTickInnerRadius: CLOCK_GEOMETRY.rotaryMinorTickInnerMinutes,
  minorTickOuterRadius: CLOCK_GEOMETRY.rotaryMinorTickOuterMinutes,
  tickInnerRadius: CLOCK_GEOMETRY.rotaryTickInnerMinutes,
  tickOuterRadius: CLOCK_GEOMETRY.rotaryTickOuterMinutes,
  fontSize: CLOCK_GEOMETRY.rotaryFontMinutes,
  className: 'rotary-text rotary-text--minutes',
  tickClassName: 'rotary-tick rotary-tick--minutes',
}

const SECONDS: RingConfig = {
  total: 60,
  step: 5,
  labelRadius: CLOCK_GEOMETRY.rotaryLabelSeconds,
  minorTickInnerRadius: CLOCK_GEOMETRY.rotaryMinorTickInnerSeconds,
  minorTickOuterRadius: CLOCK_GEOMETRY.rotaryMinorTickOuterSeconds,
  tickInnerRadius: CLOCK_GEOMETRY.rotaryTickInnerSeconds,
  tickOuterRadius: CLOCK_GEOMETRY.rotaryTickOuterSeconds,
  fontSize: CLOCK_GEOMETRY.rotaryFontSeconds,
  className: 'rotary-text rotary-text--seconds',
  tickClassName: 'rotary-tick rotary-tick--seconds',
}

function rotation(degrees: number): string {
  return `rotate(${String(degrees)} ${String(CLOCK_GEOMETRY.center)} ${String(CLOCK_GEOMETRY.center)})`
}

export function RotaryDialClock() {
  const rootRef = useRef<HTMLDivElement>(null)
  const hoursRef = useRef<SVGGElement>(null)
  const minutesRef = useRef<SVGGElement>(null)
  const secondsRef = useRef<SVGGElement>(null)
  const active = useActive(rootRef)

  const applyRotations = useCallback((date: Date) => {
    const { hours24, minutes, seconds } = getCurrentTimeParts(date)
    hoursRef.current?.setAttribute('transform', rotation(-hours24 * 15))
    minutesRef.current?.setAttribute('transform', rotation(-minutes * 6))
    secondsRef.current?.setAttribute('transform', rotation(-seconds * 6))
  }, [])

  useAnimationFrame(() => {
    applyRotations(new Date())
  }, active)

  useEffect(() => {
    if (active) return
    applyRotations(new Date())
    const timer = window.setInterval(() => {
      applyRotations(new Date())
    }, 1000)
    return () => {
      window.clearInterval(timer)
    }
  }, [active, applyRotations])

  return (
    <div className={s('clock-wrapper')} ref={rootRef}>
      <div className={s('rotary-clock')}>
        <div className={s('rotary-pointer')} />
        <svg
          className={s('rotary-clock-svg')}
          viewBox={`0 0 ${String(CLOCK_GEOMETRY.size)} ${String(CLOCK_GEOMETRY.size)}`}
          aria-hidden="true"
        >
          <circle
            className={`${s('rotary-track')} ${s('rotary-track--hours')}`}
            cx={CLOCK_GEOMETRY.center}
            cy={CLOCK_GEOMETRY.center}
            r={CLOCK_GEOMETRY.rotaryTrackHours}
          />
          <circle
            className={`${s('rotary-track')} ${s('rotary-track--minutes')}`}
            cx={CLOCK_GEOMETRY.center}
            cy={CLOCK_GEOMETRY.center}
            r={CLOCK_GEOMETRY.rotaryTrackMinutes}
          />
          <circle
            className={`${s('rotary-track')} ${s('rotary-track--seconds')}`}
            cx={CLOCK_GEOMETRY.center}
            cy={CLOCK_GEOMETRY.center}
            r={CLOCK_GEOMETRY.rotaryTrackSeconds}
          />
          <RotaryRing config={HOURS} groupRef={hoursRef} />
          <RotaryRing config={MINUTES} groupRef={minutesRef} />
          <RotaryRing config={SECONDS} groupRef={secondsRef} />
          <circle
            className={s('rotary-center-dot')}
            cx={CLOCK_GEOMETRY.center}
            cy={CLOCK_GEOMETRY.center}
            r={CLOCK_GEOMETRY.rotaryCenterDotRadius}
          />
        </svg>
      </div>
    </div>
  )
}
