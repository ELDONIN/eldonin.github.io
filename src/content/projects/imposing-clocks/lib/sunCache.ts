import type { Coordinates, SunTimes } from './sun'

/** Минимальный интерфейс Storage: кэш тестируется без DOM. */
export interface SunCacheStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

const PREFIX = 'imposing-clocks:sun:'

function place(coords: Coordinates): string {
  return coords.lat.toFixed(4) + ',' + coords.lon.toFixed(4)
}

export function zoneCacheKey(coords: Coordinates): string {
  return PREFIX + 'tz:' + place(coords)
}

export function sunCacheKey(coords: Coordinates, date: string): string {
  return PREFIX + date + ':' + place(coords)
}

export function serializeSunTimes(times: SunTimes): string {
  return JSON.stringify({
    sunrise: times.sunrise.toISOString(),
    sunset: times.sunset.toISOString(),
    timeZone: times.timeZone,
  })
}

export function parseSunTimesCache(raw: string | null): SunTimes | null {
  if (!raw) return null
  try {
    const data: unknown = JSON.parse(raw)
    if (typeof data !== 'object' || data === null) return null
    const record = data as Record<string, unknown>
    const sunrise = record.sunrise
    const sunset = record.sunset
    const timeZone = record.timeZone
    if (typeof sunrise !== 'string' || typeof sunset !== 'string' || typeof timeZone !== 'string') {
      return null
    }
    const sunriseDate = new Date(sunrise)
    const sunsetDate = new Date(sunset)
    if (Number.isNaN(sunriseDate.getTime()) || Number.isNaN(sunsetDate.getTime()) || !timeZone) {
      return null
    }
    return { sunrise: sunriseDate, sunset: sunsetDate, timeZone }
  } catch {
    return null
  }
}

export function readZone(storage: SunCacheStorage, coords: Coordinates): string | null {
  try {
    const value = storage.getItem(zoneCacheKey(coords))
    return value ? value : null
  } catch {
    return null
  }
}

export function writeZone(storage: SunCacheStorage, coords: Coordinates, timeZone: string): void {
  try {
    storage.setItem(zoneCacheKey(coords), timeZone)
  } catch {
    /* хранилище недоступно */
  }
}

export function readSun(
  storage: SunCacheStorage,
  coords: Coordinates,
  date: string,
): SunTimes | null {
  try {
    return parseSunTimesCache(storage.getItem(sunCacheKey(coords, date)))
  } catch {
    return null
  }
}

export function writeSun(
  storage: SunCacheStorage,
  coords: Coordinates,
  date: string,
  times: SunTimes,
): void {
  try {
    storage.setItem(sunCacheKey(coords, date), serializeSunTimes(times))
  } catch {
    /* хранилище недоступно */
  }
}
