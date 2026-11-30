'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useActive } from '@/shared/lib/host/useActive'
import { useAnimationFrame } from '@/shared/lib/host/useAnimationFrame'
import { CLOCK_GEOMETRY } from '../lib/geometry'
import {
  describePieSlice,
  getCircleAngle,
  getCurrentTimeParts,
  getDateStringInTimeZone,
  getTimePartsInTimeZone,
  polarToCartesian,
} from '../lib/time'
import {
  fallbackSunTimes,
  getSunTimes,
  getTimeZone,
  type Coordinates,
  type SunTimes,
} from '../lib/sun'
import { readSun, readZone, writeSun, writeZone } from '../lib/sunCache'
import { LocationMap } from './LocationMap'
import { s } from './classes'

const HOURS = Array.from({ length: 24 }, (_, index) => index)
const SECONDS = Array.from({ length: 60 }, (_, index) => index)
const DEFAULT_LOCATION: Coordinates = { lat: 55.7558, lon: 37.6173 }

interface SunriseSunsetClockProps {
  mapOpen: boolean
  onMapOpenChange: (open: boolean) => void
}

export function SunriseSunsetClock({ mapOpen, onMapOpenChange }: SunriseSunsetClockProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const hourHandRef = useRef<SVGLineElement>(null)
  const hourHandNightRef = useRef<SVGLineElement>(null)
  const minuteHandRef = useRef<SVGLineElement>(null)
  const secondHandRef = useRef<SVGLineElement>(null)
  const active = useActive(rootRef)
  const [location, setLocation] = useState<Coordinates>(DEFAULT_LOCATION)
  const [sun, setSun] = useState<SunTimes>(() =>
    fallbackSunTimes(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'),
  )

  useEffect(() => {
    const controller = new AbortController()
    let storage: Storage | null = null
    try {
      storage = window.sessionStorage
    } catch {
      storage = null
    }
    void (async () => {
      try {
        let timeZone = storage ? readZone(storage, location) : null
        if (!timeZone) {
          timeZone = await getTimeZone(location.lat, location.lon, controller.signal)
          if (controller.signal.aborted) return
          if (storage) writeZone(storage, location, timeZone)
        }
        const date = getDateStringInTimeZone(timeZone)
        const cached = storage ? readSun(storage, location, date) : null
        if (cached) {
          if (!controller.signal.aborted) setSun(cached)
          return
        }
        const times = await getSunTimes(
          location.lat,
          location.lon,
          date,
          timeZone,
          controller.signal,
        )
        if (controller.signal.aborted) return
        setSun(times)
        if (storage) writeSun(storage, location, date, times)
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return
        if (!controller.signal.aborted) setSun(fallbackSunTimes(sun.timeZone))
      }
    })()
    return () => {
      controller.abort()
    }
    // sun.timeZone нужен только как fallback при ошибке.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.lat, location.lon])

  const applyHands = useCallback((date: Date) => {
    const { seconds, minutes, hours24 } = getCurrentTimeParts(date)
    const hourAngle = getCircleAngle(hours24, 24)
    const minuteAngle = getCircleAngle(minutes, 60)
    const secondAngle = getCircleAngle(seconds, 60)
    const hourPoint = polarToCartesian(CLOCK_GEOMETRY.classicHourHandLength, hourAngle)
    const minutePoint = polarToCartesian(
      CLOCK_GEOMETRY.classicMinutesHandLength,
      minuteAngle,
      CLOCK_GEOMETRY.center,
      CLOCK_GEOMETRY.classicSecondsSubdialCenterY,
    )
    const secondPoint = polarToCartesian(
      CLOCK_GEOMETRY.classicSecondsHandLength,
      secondAngle,
      CLOCK_GEOMETRY.center,
      CLOCK_GEOMETRY.classicSecondsSubdialCenterY,
    )

    hourHandRef.current?.setAttribute('x2', String(hourPoint.x))
    hourHandRef.current?.setAttribute('y2', String(hourPoint.y))
    hourHandNightRef.current?.setAttribute('x2', String(hourPoint.x))
    hourHandNightRef.current?.setAttribute('y2', String(hourPoint.y))
    minuteHandRef.current?.setAttribute('x2', String(minutePoint.x))
    minuteHandRef.current?.setAttribute('y2', String(minutePoint.y))
    secondHandRef.current?.setAttribute('x2', String(secondPoint.x))
    secondHandRef.current?.setAttribute('y2', String(secondPoint.y))
  }, [])

  useAnimationFrame(() => {
    applyHands(new Date())
  }, active)

  useEffect(() => {
    if (active) return
    applyHands(new Date())
    const timer = window.setInterval(() => {
      applyHands(new Date())
    }, 1000)
    return () => {
      window.clearInterval(timer)
    }
  }, [active, applyHands])

  const initial = getCurrentTimeParts()
  const initialHourPoint = polarToCartesian(
    CLOCK_GEOMETRY.classicHourHandLength,
    getCircleAngle(initial.hours24, 24),
  )
  const initialMinutePoint = polarToCartesian(
    CLOCK_GEOMETRY.classicMinutesHandLength,
    getCircleAngle(initial.minutes, 60),
    CLOCK_GEOMETRY.center,
    CLOCK_GEOMETRY.classicSecondsSubdialCenterY,
  )
  const initialSecondPoint = polarToCartesian(
    CLOCK_GEOMETRY.classicSecondsHandLength,
    getCircleAngle(initial.seconds, 60),
    CLOCK_GEOMETRY.center,
    CLOCK_GEOMETRY.classicSecondsSubdialCenterY,
  )

  const sunrise = getTimePartsInTimeZone(sun.sunrise, sun.timeZone)
  const sunset = getTimePartsInTimeZone(sun.sunset, sun.timeZone)
  const sunriseHours = sunrise.hours + sunrise.minutes / 60 + sunrise.seconds / 3600
  const sunsetHours = sunset.hours + sunset.minutes / 60 + sunset.seconds / 3600
  const sunriseAngle = getCircleAngle(sunriseHours, 24)
  const sunsetAngle = getCircleAngle(sunsetHours, 24)
  const day = describePieSlice(
    CLOCK_GEOMETRY.classicDayNightRadius,
    sunriseAngle,
    sunsetAngle,
    'day-section',
  )
  const night = describePieSlice(
    CLOCK_GEOMETRY.classicDayNightRadius,
    sunsetAngle,
    sunriseAngle + 2 * Math.PI,
    'night-section',
  )

  return (
    <div className={s('clock-wrapper')} ref={rootRef}>
      <div className={s('clock-container')}>
        <svg
          className={s('clock-svg')}
          viewBox={`0 0 ${String(CLOCK_GEOMETRY.size)} ${String(CLOCK_GEOMETRY.size)}`}
        >
          <defs>
            <clipPath id="night-clip" clipPathUnits="userSpaceOnUse">
              <path d={night.path} />
            </clipPath>
          </defs>
          <circle
            cx={CLOCK_GEOMETRY.center}
            cy={CLOCK_GEOMETRY.center}
            r={CLOCK_GEOMETRY.classicOuterRadius}
            className={s('metal-ring')}
          />
          <path className={s(day.className)} d={day.path} />
          <path className={s(night.className)} d={night.path} />
          <g>
            {HOURS.map((hour) => {
              const angle = getCircleAngle(hour, 24)
              const inner = polarToCartesian(CLOCK_GEOMETRY.classicMarkerInnerRadius, angle)
              const outer = polarToCartesian(CLOCK_GEOMETRY.classicMarkerOuterRadius, angle)
              const label = polarToCartesian(CLOCK_GEOMETRY.classicMarkerLabelRadius, angle)
              return (
                <g key={hour}>
                  <line
                    x1={inner.x}
                    y1={inner.y}
                    x2={outer.x}
                    y2={outer.y}
                    className={s('marker')}
                  />
                  <line
                    x1={inner.x}
                    y1={inner.y}
                    x2={outer.x}
                    y2={outer.y}
                    className={s('marker-night')}
                    clipPath="url(#night-clip)"
                  />
                  <text x={label.x} y={label.y} className={s('marker-number')}>
                    {hour}
                  </text>
                  <text
                    x={label.x}
                    y={label.y}
                    className={s('marker-number-night')}
                    clipPath="url(#night-clip)"
                  >
                    {hour}
                  </text>
                </g>
              )
            })}
          </g>
          <g>
            <circle
              cx={CLOCK_GEOMETRY.center}
              cy={CLOCK_GEOMETRY.classicSecondsSubdialCenterY}
              r={CLOCK_GEOMETRY.classicSecondsSubdialRadius}
              className={s('seconds-subdial')}
            />
            {SECONDS.map((second) => {
              const angle = getCircleAngle(second, 60)
              const major = second % 5 === 0
              const inner = polarToCartesian(
                major
                  ? CLOCK_GEOMETRY.classicSecondsSubdialMajorInnerRadius
                  : CLOCK_GEOMETRY.classicSecondsSubdialMinorInnerRadius,
                angle,
                CLOCK_GEOMETRY.center,
                CLOCK_GEOMETRY.classicSecondsSubdialCenterY,
              )
              const outer = polarToCartesian(
                CLOCK_GEOMETRY.classicSecondsSubdialOuterRadius,
                angle,
                CLOCK_GEOMETRY.center,
                CLOCK_GEOMETRY.classicSecondsSubdialCenterY,
              )
              const label = polarToCartesian(
                CLOCK_GEOMETRY.classicSecondsSubdialLabelRadius,
                angle,
                CLOCK_GEOMETRY.center,
                CLOCK_GEOMETRY.classicSecondsSubdialCenterY,
              )
              return (
                <g key={second}>
                  <line
                    x1={inner.x}
                    y1={inner.y}
                    x2={outer.x}
                    y2={outer.y}
                    className={
                      major
                        ? `${s('seconds-subdial-tick')} ${s('seconds-subdial-tick--major')}`
                        : s('seconds-subdial-tick')
                    }
                  />
                  {second % 10 === 0 ? (
                    <text x={label.x} y={label.y} className={s('seconds-subdial-label')}>
                      {second}
                    </text>
                  ) : null}
                </g>
              )
            })}
            <line
              ref={hourHandRef}
              x1={CLOCK_GEOMETRY.center}
              y1={CLOCK_GEOMETRY.center}
              x2={initialHourPoint.x}
              y2={initialHourPoint.y}
              className={s('hour-hand')}
            />
            <line
              ref={hourHandNightRef}
              x1={CLOCK_GEOMETRY.center}
              y1={CLOCK_GEOMETRY.center}
              x2={initialHourPoint.x}
              y2={initialHourPoint.y}
              className={s('hour-hand-night')}
              clipPath="url(#night-clip)"
            />
            <line
              ref={minuteHandRef}
              x1={CLOCK_GEOMETRY.center}
              y1={CLOCK_GEOMETRY.classicSecondsSubdialCenterY}
              x2={initialMinutePoint.x}
              y2={initialMinutePoint.y}
              className={s('minutes-subdial-hand')}
            />
            <line
              ref={secondHandRef}
              x1={CLOCK_GEOMETRY.center}
              y1={CLOCK_GEOMETRY.classicSecondsSubdialCenterY}
              x2={initialSecondPoint.x}
              y2={initialSecondPoint.y}
              className={s('seconds-subdial-hand')}
            />
            <circle
              cx={CLOCK_GEOMETRY.center}
              cy={CLOCK_GEOMETRY.classicSecondsSubdialCenterY}
              r={2.5}
              className={s('seconds-subdial-center')}
            />
            <circle
              cx={CLOCK_GEOMETRY.center}
              cy={CLOCK_GEOMETRY.center}
              r={CLOCK_GEOMETRY.classicCenterDotRadius}
              className={s('center-circle')}
            />
          </g>
        </svg>

        <LocationMap
          open={mapOpen}
          location={location}
          onPick={(lat, lon) => {
            setLocation({ lat, lon })
            onMapOpenChange(false)
          }}
          onClose={() => {
            onMapOpenChange(false)
          }}
        />
      </div>
    </div>
  )
}
