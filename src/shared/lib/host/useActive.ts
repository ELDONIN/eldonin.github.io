'use client'

import { useEffect, useState } from 'react'
import type { RefObject } from 'react'

/** Блок виден, вкладка активна и анимация не отключена пользователем. */
export function useActive(ref: RefObject<HTMLElement | null>): boolean {
  const [inView, setInView] = useState(false)
  const [tabVisible, setTabVisible] = useState(true)
  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) setInView(entry.isIntersecting)
    })
    observer.observe(el)
    return () => {
      observer.disconnect()
    }
  }, [ref])

  useEffect(() => {
    const update = () => {
      setTabVisible(!document.hidden)
    }
    update()
    document.addEventListener('visibilitychange', update)
    return () => {
      document.removeEventListener('visibilitychange', update)
    }
  }, [])

  // prefers-reduced-motion может переключиться на лету — слушаем matchMedia.
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => {
      setReducedMotion(query.matches)
    }
    update()
    query.addEventListener('change', update)
    return () => {
      query.removeEventListener('change', update)
    }
  }, [])

  return inView && tabVisible && !reducedMotion
}
