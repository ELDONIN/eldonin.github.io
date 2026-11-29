import { describe, expect, it } from 'vitest'
import {
  getCircleAngle,
  getCurrentTimeParts,
  getDateStringInTimeZone,
  getRetrogradeAngle,
  getTimePartsInTimeZone,
  polarToCartesian,
} from './time'

describe('clock time geometry', () => {
  it('строит точку на окружности и угол с верхней точки', () => {
    expect(polarToCartesian(10, 0, 200, 200)).toEqual({ x: 210, y: 200 })
    expect(getCircleAngle(0, 60)).toBeCloseTo(-Math.PI / 2)
    expect(getCircleAngle(15, 60)).toBeCloseTo(0)
  })

  it('разбивает время на части для стрелок', () => {
    const parts = getCurrentTimeParts(new Date(2020, 0, 1, 13, 30, 15))
    expect(parts.hours24).toBeCloseTo(13.5)
    expect(parts.hours12).toBeCloseTo(1.5)
    expect(parts.minutes).toBeCloseTo(30.25)
    expect(parts.seconds).toBeCloseTo(15)
  })

  it('переводит часы и дату в часовой пояс', () => {
    expect(getDateStringInTimeZone('UTC', new Date('2020-01-02T03:04:05Z'))).toBe('2020-01-02')
    expect(getTimePartsInTimeZone(new Date('2020-01-02T03:04:05Z'), 'UTC')).toEqual({
      hours: 3,
      minutes: 4,
      seconds: 5,
    })
  })

  it('возвращает ретроградные углы от 180 к 360 градусам', () => {
    expect(getRetrogradeAngle(0)).toBeCloseTo(Math.PI)
    expect(getRetrogradeAngle(30)).toBeCloseTo(Math.PI * 1.5)
    expect(getRetrogradeAngle(60)).toBeCloseTo(Math.PI * 2)
  })
})
