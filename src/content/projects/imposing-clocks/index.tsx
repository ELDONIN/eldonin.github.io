'use client'

import { useEffect, useRef, useState } from 'react'
import { isNextNavigationKey, isPrevNavigationKey, wrapIndex } from '@/shared/lib/host/navigation'
import { attachTapSides } from '@/shared/lib/host/tap'
import { useGlobalKeys } from '@/shared/lib/host/useGlobalKeys'
import { SunriseSunsetClock } from './ui/SunriseSunsetClock'
import { RotaryDialClock } from './ui/RotaryDialClock'
import { RetrogradeClock } from './ui/RetrogradeClock'
import { BinaryClock } from './ui/BinaryClock'
import { OrbitClock } from './ui/OrbitClock'
import { s } from './ui/classes'

const MOBILE_HINT = 'Tap the left and right edges of the screen to switch'
const DESKTOP_HINT = '← → or A/D'
const MAP_SHORTCUT_HINT = 'M: select map point'

const CLOCKS = [
  { title: 'Sunrise/Sunset Clock', hasMap: true },
  { title: 'Rotary Dial Clock', hasMap: false },
  { title: 'Retrograde Clock', hasMap: false },
  { title: 'Binary Clock', hasMap: false },
  { title: 'Orbit Like Clock', hasMap: false },
] as const

export default function Project() {
  const rootRef = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const [mapOpen, setMapOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const query = window.matchMedia('(max-width: 48rem)')
    const update = (): void => {
      setIsMobile(query.matches)
    }
    update()
    query.addEventListener('change', update)
    return () => {
      query.removeEventListener('change', update)
    }
  }, [])

  // Клавиши получает только активный блок: арбитр не даёт двум проектам спорить (ADR 0011).
  useGlobalKeys(rootRef, (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return

    const mapShortcut =
      event.key === 'm' || event.key === 'M' || event.key === 'ь' || event.key === 'Ь'

    if (CLOCKS[index]?.hasMap && mapShortcut) {
      event.preventDefault()
      setMapOpen((open) => !open)
      return
    }

    if (mapOpen && event.key === 'Escape') {
      event.preventDefault()
      setMapOpen(false)
      return
    }

    if (isNextNavigationKey(event.key)) {
      event.preventDefault()
      setIndex((current) => wrapIndex(current, 1, CLOCKS.length))
      setMapOpen(false)
      return
    }

    if (isPrevNavigationKey(event.key)) {
      event.preventDefault()
      setIndex((current) => wrapIndex(current, -1, CLOCKS.length))
      setMapOpen(false)
    }
  })

  // Тап по половине проекта, а не по всему окну: шапка и кнопка темы не листают часы.
  useEffect(() => {
    if (mapOpen) return
    const root = rootRef.current
    if (!root) return
    return attachTapSides(root, {
      onPrev: () => {
        setIndex((current) => wrapIndex(current, -1, CLOCKS.length))
        setMapOpen(false)
      },
      onNext: () => {
        setIndex((current) => wrapIndex(current, 1, CLOCKS.length))
        setMapOpen(false)
      },
    })
  }, [mapOpen])

  const current = CLOCKS[index] ?? CLOCKS[0]
  const hint = isMobile ? MOBILE_HINT : DESKTOP_HINT

  return (
    <div className={s('clock-root')} ref={rootRef}>
      <div className={s('stage')}>
        <section className={s('clock-view')}>
          {index === 0 ? (
            <SunriseSunsetClock mapOpen={mapOpen} onMapOpenChange={setMapOpen} />
          ) : index === 1 ? (
            <RotaryDialClock />
          ) : index === 2 ? (
            <RetrogradeClock />
          ) : index === 3 ? (
            <BinaryClock />
          ) : (
            <OrbitClock />
          )}
        </section>
      </div>
      <aside className={s('clock-caption')} aria-live="polite">
        <h2 className={s('clock-caption-title')}>{current.title}</h2>
        <p className={s('clock-caption-hint')} lang="en">
          {hint}
          {current.hasMap ? ` | ${MAP_SHORTCUT_HINT}` : ''}
        </p>
      </aside>
    </div>
  )
}
