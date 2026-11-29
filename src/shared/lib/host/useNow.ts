'use client'

import { useEffect, useState } from 'react'

/** Текущее время с заданным интервалом (для часов и календарных подписей). */
export function useNow(intervalMs = 1000, enabled = true): Date {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    if (!enabled) return
    const update = (): void => {
      setNow(new Date())
    }
    update()
    const timer = window.setInterval(update, intervalMs)
    return () => {
      window.clearInterval(timer)
    }
  }, [intervalMs, enabled])

  return now
}
