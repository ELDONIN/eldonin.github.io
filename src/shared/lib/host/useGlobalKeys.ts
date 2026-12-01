'use client'

import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import { claimGlobalKeys, type KeyHandler } from './keys'

/**
 * Глобальные клавиши блока через арбитр `shared/lib/host/keys`: на странице
 * активен только один владелец, слушатель снимается при размонтировании.
 */
export function useGlobalKeys(
  target: RefObject<HTMLElement | null>,
  handler: KeyHandler,
  enabled = true,
): void {
  const latest = useRef(handler)
  useEffect(() => {
    latest.current = handler
  })

  useEffect(() => {
    const element = target.current
    if (!enabled || !element) return
    return claimGlobalKeys(element, (event) => {
      latest.current(event)
    })
  }, [target, enabled])
}
