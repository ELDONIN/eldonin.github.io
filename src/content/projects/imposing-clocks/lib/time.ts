/** Чистые вычисления времени и геометрии циферблатов. */

export const CLOCK_DIAMETER = 400
export const CLOCK_CENTER = CLOCK_DIAMETER / 2

export interface Point {
  x: number
  y: number
}

export interface TimeParts {
  now: Date
  seconds: number
  minutes: number
  hours12: number
  hours24: number
}

export interface TimeZoneParts {
  hours: number
  minutes: number
  seconds: number
}

export function polarToCartesian(
  radius: number,
  angle: number,
  centerX = CLOCK_CENTER,
  centerY = CLOCK_CENTER,
): Point {
  return {
    x: centerX + radius * Math.cos(angle),
    y: centerY + radius * Math.sin(angle),
  }
}

export function getCircleAngle(value: number, total: number, offsetDegrees = -90): number {
  return (((value / total) * 360 + offsetDegrees) * Math.PI) / 180
}

export function describePieSlice(
  radius: number,
  startAngle: number,
  endAngle: number,
  className: string,
  centerX = CLOCK_CENTER,
  centerY = CLOCK_CENTER,
): { path: string; className: string } {
  const start = polarToCartesian(radius, startAngle, centerX, centerY)
  const end = polarToCartesian(radius, endAngle, centerX, centerY)
  const sweep = (((endAngle - startAngle) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)
  const largeArc = sweep > Math.PI ? 1 : 0
  return {
    path: [
      'M',
      centerX,
      centerY,
      'L',
      start.x,
      start.y,
      'A',
      radius,
      radius,
      0,
      largeArc,
      1,
      end.x,
      end.y,
      'Z',
    ].join(' '),
    className,
  }
}

export function getCurrentTimeParts(now = new Date()): TimeParts {
  const seconds = now.getSeconds() + now.getMilliseconds() / 1000
  const minutes = now.getMinutes() + seconds / 60
  const hours12 = (now.getHours() % 12) + minutes / 60
  const hours24 = now.getHours() + minutes / 60
  return { now, seconds, minutes, hours12, hours24 }
}

export function getDateStringInTimeZone(timeZone: string, date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((part) => [part.type, part.value]),
  ) as Record<string, string | undefined>
  return `${parts.year ?? ''}-${parts.month ?? ''}-${parts.day ?? ''}`
}

export function getTimePartsInTimeZone(date: Date, timeZone: string): TimeZoneParts {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((part) => [part.type, part.value]),
  ) as Record<string, string | undefined>
  return {
    hours: Number(parts.hour ?? 0),
    minutes: Number(parts.minute ?? 0),
    seconds: Number(parts.second ?? 0),
  }
}

export function formatCoordinate(value: number, positive: string, negative: string): string {
  const suffix = value >= 0 ? positive : negative
  return `${Math.abs(value).toFixed(2)}° ${suffix}`
}

export function getRetrogradeAngle(value: number): number {
  return Math.PI + (value / 60) * Math.PI
}
