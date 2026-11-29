import { describe, expect, it } from 'vitest'
import { fallbackSunTimes, parseSunTimes } from './sun'

describe('sun times', () => {
  it('разбирает успешный ответ sunrise-sunset', () => {
    const parsed = parseSunTimes(
      {
        status: 'OK',
        tzid: 'Europe/Moscow',
        results: {
          sunrise: '2026-05-01T04:45:00+03:00',
          sunset: '2026-05-01T20:12:00+03:00',
        },
      },
      'UTC',
    )
    expect(parsed?.timeZone).toBe('Europe/Moscow')
    expect(parsed?.sunrise.toISOString()).toBe('2026-05-01T01:45:00.000Z')
    expect(parsed?.sunset.toISOString()).toBe('2026-05-01T17:12:00.000Z')
  })

  it('отбрасывает невалидные ответы', () => {
    expect(parseSunTimes(null, 'UTC')).toBeNull()
    expect(parseSunTimes({ status: 'INVALID_REQUEST' }, 'UTC')).toBeNull()
    expect(
      parseSunTimes({ status: 'OK', results: { sunrise: 'nope', sunset: 'nope' } }, 'UTC'),
    ).toBeNull()
  })

  it('даёт запасные 06:00 и 18:00', () => {
    const fallback = fallbackSunTimes('UTC', new Date('2026-05-01T00:00:00Z'))
    expect(fallback.timeZone).toBe('UTC')
    expect(fallback.sunrise.getHours()).toBe(6)
    expect(fallback.sunset.getHours()).toBe(18)
    expect(fallback.sunset.getTime()).toBeGreaterThan(fallback.sunrise.getTime())
  })
})
