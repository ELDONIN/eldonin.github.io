'use client'

import { useEffect, useRef } from 'react'
import { mountAsciiCollection } from './main'
import './ascii.css'

function loadFont(): Promise<void> {
  // Пиксельный шрифт 8x16 определяет размер знакоместа; пока он не загружен,
  // первый расчёт сетки идёт по fallback-шрифту и терминал рендерится неправильно.
  return Promise.race([
    document.fonts
      .load('16px "IBM VGA 8x16"')
      .then(() => undefined)
      .catch(() => undefined),
    new Promise<void>((resolve) => {
      setTimeout(resolve, 2500)
    }),
  ])
}

export default function Project() {
  const rootRef = useRef<HTMLDivElement>(null)
  const terminalRef = useRef<HTMLPreElement>(null)

  useEffect(() => {
    const rootEl = rootRef.current
    const terminalEl = terminalRef.current
    if (!rootEl || !terminalEl) return

    let destroy: (() => void) | undefined
    let cancelled = false

    async function boot(): Promise<void> {
      await loadFont()
      if (cancelled || !rootEl || !terminalEl) return
      destroy = mountAsciiCollection(rootEl, terminalEl)
    }

    void boot()

    return () => {
      cancelled = true
      destroy?.()
    }
  }, [])

  return (
    <div className="ascii-root" ref={rootRef}>
      <main className="terminal-shell">
        <pre className="terminal" ref={terminalRef} />
      </main>
    </div>
  )
}
