'use client'

import { type KeyboardEvent, useCallback, useEffect, useRef, useState } from 'react'
import { CanvasHost, type SketchFactory } from '@/shared/ui/CanvasHost/CanvasHost'
import { createSketch } from './sketch'
import styles from './index.module.css'

export default function Project() {
  const [helpOpen, setHelpOpen] = useState(false)
  const helpOpenRef = useRef(false)
  helpOpenRef.current = helpOpen
  const helpButtonRef = useRef<HTMLButtonElement>(null)
  const helpWindowRef = useRef<HTMLDivElement>(null)
  const helpCloseRef = useRef<HTMLButtonElement>(null)
  const wasHelpOpen = useRef(false)

  const create = useCallback<SketchFactory>((canvas, host) => {
    return createSketch(canvas, host, {
      onHelpChange: setHelpOpen,
      isHelpOpen: () => helpOpenRef.current,
    })
  }, [])

  // Открытая подсказка — модальный диалог: фокус внутрь, после закрытия — обратно на кнопку.
  useEffect(() => {
    if (helpOpen) {
      wasHelpOpen.current = true
      helpCloseRef.current?.focus()
    } else if (wasHelpOpen.current) {
      wasHelpOpen.current = false
      helpButtonRef.current?.focus()
    }
  }, [helpOpen])

  function closeHelp(): void {
    setHelpOpen(false)
  }

  function onHelpKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    const key = event.key.toLowerCase()
    if (event.key === 'Escape' || key === 'h' || key === 'р') {
      event.preventDefault()
      closeHelp()
      return
    }
    if (event.key !== 'Tab') return

    const windowEl = helpWindowRef.current
    if (!windowEl) return
    const focusable = Array.from(
      windowEl.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((element) => !element.hasAttribute('disabled'))
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (!first || !last) {
      event.preventDefault()
      return
    }
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <div className={styles.root}>
      <CanvasHost create={create} />
      <button
        type="button"
        className={styles.helpHint}
        ref={helpButtonRef}
        onClick={() => {
          setHelpOpen(true)
        }}
        aria-haspopup="dialog"
        aria-expanded={helpOpen}
        aria-controls="gol-help-dialog"
        lang="en"
      >
        Press &quot;H&quot; for help
      </button>
      {helpOpen && (
        <div
          className={styles.helpOverlay}
          id="gol-help-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gol-help-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeHelp()
          }}
          onKeyDown={onHelpKeyDown}
        >
          <div className={styles.helpWindow} ref={helpWindowRef} lang="en">
            <div className={styles.helpHeader}>
              <h2 className={styles.helpTitle} id="gol-help-title">
                Controls
              </h2>
              <button
                type="button"
                className={styles.helpClose}
                ref={helpCloseRef}
                onClick={closeHelp}
              >
                Close
              </button>
            </div>
            <dl>
              <dt>Left mouse drag</dt>
              <dd>Rotate the torus (pan in flat view)</dd>
              <dt>Right mouse drag</dt>
              <dd>Draw living cells</dd>
              <dt>Middle mouse drag</dt>
              <dd>Pan the view</dd>
              <dt>Mouse wheel</dt>
              <dd>Zoom in / out</dd>
              <dt>R</dt>
              <dd>Reset view (rotation, pan, zoom)</dd>
              <dt>G</dt>
              <dd>Pause / resume the simulation</dd>
              <dt>S</dt>
              <dd>Toggle auto-rotation</dd>
              <dt>D</dt>
              <dd>Switch torus / flat view</dd>
              <dt>H / Escape</dt>
              <dd>Show / hide this help</dd>
              <dt>F5</dt>
              <dd>Restart</dd>
            </dl>
          </div>
        </div>
      )}
    </div>
  )
}
