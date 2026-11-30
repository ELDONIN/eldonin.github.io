import { describe, expect, it } from 'vitest'
import {
  parseSunTimesCache,
  readSun,
  serializeSunTimes,
  sunCacheKey,
  writeSun,
  zoneCacheKey,
} from './sunCache'

function memoryStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value)
    },
  }
}

const coords = { lat: 55.7558, lon: 37.6173 }

describe('sunCache', () => {
  it('ключ зависит от координат и даты', () => {
    expect(sunCacheKey(coords, '2026-11-30')).toBe(sunCacheKey(coords, '2026-11-30'))
    expect(sunCacheKey(coords, '2026-11-30')).not.toBe(sunCacheKey(coords, '2026-12-01'))
    expect(zoneCacheKey(coords)).toContain('tz:')
  })

  it('сериализация и разбор сохраняют время и зону', () => {
    const times = {
      sunrise: new Date('2026-11-30T04:20:00.000Z'),
      sunset: new Date('2026-11-30T13:10:00.000Z'),
      timeZone: 'Europe/Moscow',
    }
    const parsed = parseSunTimesCache(serializeSunTimes(times))
    expect(parsed?.sunrise.toISOString()).toBe(times.sunrise.toISOString())
    expect(parsed?.sunset.toISOString()).toBe(times.sunset.toISOString())
    expect(parsed?.timeZone).toBe(times.timeZone)
  })

  it('битые данные → null', () => {
    expect(parseSunTimesCache(null)).toBeNull()
    expect(parseSunTimesCache('not json')).toBeNull()
    expect(parseSunTimesCache('{"sunrise":"bad"}')).toBeNull()
  })

  it('читает и пишет через хранилище', () => {
    const storage = memoryStorage()
    const times = {
      sunrise: new Date('2026-11-30T04:20:00.000Z'),
      sunset: new Date('2026-11-30T13:10:00.000Z'),
      timeZone: 'Europe/Moscow',
    }
    writeSun(storage, coords, '2026-11-30', times)
    expect(readSun(storage, coords, '2026-11-30')?.timeZone).toBe('Europe/Moscow')
  })
})
