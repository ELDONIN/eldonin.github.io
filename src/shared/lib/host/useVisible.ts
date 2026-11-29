'use client'

import { useEffect, useState } from 'react'
import type { RefObject } from 'react'

/**
 * Блок виден и вкладка активна. В отличие от `useActive` не отключает
 * анимацию при `prefers-reduced-motion`: нужно играм, где тик — часть контента.
 */
export function useVisible(ref: RefObject<HTMLElement | null>): boolean {
  const [inView, setInView] = useState(false)
  const [tabVisible, setTabVisible] = useState(true)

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
    const update = (): void => {
      setTabVisible(!document.hidden)
    }
    update()
    document.addEventListener('visibilitychange', update)
    return () => {
      document.removeEventListener('visibilitychange', update)
    }
  }, [])

  return inView && tabVisible
}
