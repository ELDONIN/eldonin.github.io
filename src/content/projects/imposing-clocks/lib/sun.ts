/** Восход/закат и часовой пояс через открытые API с безопасным fallback. */

export interface Coordinates {
  lat: number
  lon: number
}

export interface SunTimes {
  sunrise: Date
  sunset: Date
  timeZone: string
}

interface SunriseResponse {
  status?: unknown
  tzid?: unknown
  results?: { sunrise?: unknown; sunset?: unknown }
}

interface MeteoResponse {
  timezone?: unknown
}

function fallbackSunTimes(timeZone: string, now = new Date()): SunTimes {
  const sunrise = new Date(now)
  const sunset = new Date(now)
  sunrise.setHours(6, 0, 0, 0)
  sunset.setHours(18, 0, 0, 0)
  return { sunrise, sunset, timeZone }
}

export function parseSunTimes(data: unknown, fallbackZone: string): SunTimes | null {
  if (typeof data !== 'object' || data === null) return null
  const response = data as SunriseResponse
  const results = response.results
  if (response.status !== 'OK' || !results) {
    return null
  }
  const sunrise = results.sunrise
  const sunset = results.sunset
  if (typeof sunrise !== 'string' || typeof sunset !== 'string') return null
  const sunriseDate = new Date(sunrise)
  const sunsetDate = new Date(sunset)
  if (Number.isNaN(sunriseDate.getTime()) || Number.isNaN(sunsetDate.getTime())) return null
  return {
    sunrise: sunriseDate,
    sunset: sunsetDate,
    timeZone: typeof response.tzid === 'string' && response.tzid ? response.tzid : fallbackZone,
  }
}

export async function getTimeZone(lat: number, lon: number, signal?: AbortSignal): Promise<string> {
  try {
    const url = new URL('https://api.open-meteo.com/v1/forecast')
    url.searchParams.set('latitude', String(lat))
    url.searchParams.set('longitude', String(lon))
    url.searchParams.set('timezone', 'auto')
    url.searchParams.set('forecast_days', '1')
    const response = await fetch(url, { signal })
    const data: unknown = await response.json()
    if (typeof data === 'object' && data !== null) {
      const timezone = (data as MeteoResponse).timezone
      if (typeof timezone === 'string' && timezone) return timezone
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    console.error('Ошибка получения часового пояса:', error)
  }
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

export async function getSunTimes(
  lat: number,
  lon: number,
  date: string,
  timeZone: string,
  signal?: AbortSignal,
): Promise<SunTimes> {
  try {
    const url = new URL('https://api.sunrise-sunset.org/json')
    url.searchParams.set('lat', String(lat))
    url.searchParams.set('lng', String(lon))
    url.searchParams.set('formatted', '0')
    url.searchParams.set('date', date)
    url.searchParams.set('tzid', timeZone)
    const response = await fetch(url, { signal })
    const data: unknown = await response.json()
    const parsed = parseSunTimes(data, timeZone)
    if (parsed) return parsed
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    console.error('Ошибка получения солнечных данных:', error)
  }
  return fallbackSunTimes(timeZone)
}

export async function loadSunTimes(
  coordinates: Coordinates,
  date: string,
  signal?: AbortSignal,
): Promise<SunTimes> {
  const timeZone = await getTimeZone(coordinates.lat, coordinates.lon, signal)
  return getSunTimes(coordinates.lat, coordinates.lon, date, timeZone, signal)
}

export { fallbackSunTimes }
