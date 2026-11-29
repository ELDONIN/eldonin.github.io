'use client'

import { useEffect, useRef } from 'react'

/**
 * rAF-цикл для DOM/SVG-проектов. Централизует requestAnimationFrame,
 * чтобы в `src/content/projects/**` не было прямых вызовов (AGENTS.md).
 */
export function useAnimationFrame(
  callback: (time: number, deltaMs: number) => void,
  enabled = true,
): void {
  const callbackRef = useRef(callback)
  callbackRef.current = callback

  useEffect(() => {
    if (!enabled || typeof requestAnimationFrame === 'undefined') return

    let frameId = 0
    let last = performance.now()
    let first = true

    const tick = (time: number): void => {
      const delta = first ? 0 : time - last
      first = false
      last = time
      callbackRef.current(time, delta)
      frameId = requestAnimationFrame(tick)
    }

    frameId = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frameId)
    }
  }, [enabled])
}
