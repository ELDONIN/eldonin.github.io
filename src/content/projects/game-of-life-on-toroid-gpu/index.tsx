'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { CanvasHost, type SketchFactory } from '@/shared/ui/CanvasHost/CanvasHost'
import { createSketch } from './sketch'
import styles from './index.module.css'

export default function Project() {
  const [helpOpen, setHelpOpen] = useState(false)
  const helpOpenRef = useRef(false)
  helpOpenRef.current = helpOpen
  const helpButtonRef = useRef<HTMLButtonElement>(null)
  const helpDialogRef = useRef<HTMLDivElement>(null)

  // Диалог справки: фокус внутрь при открытии и возврат на кнопку при закрытии.
  useEffect(() => {
    if (!helpOpen) return
    const dialog = helpDialogRef.current
    const button = helpButtonRef.current
    dialog?.focus()
    return () => {
      button?.focus()
    }
  }, [helpOpen])

  const create = useCallback<SketchFactory>((canvas, host) => {
    return createSketch(canvas, host, {
      onHelpChange: setHelpOpen,
      isHelpOpen: () => helpOpenRef.current,
    })
  }, [])

  function closeHelp(): void {
    setHelpOpen(false)
  }

  return (
    <div className={styles.root}>
      <CanvasHost
        create={create}
        label="Игра «Жизнь» на торе: объёмная сетка живых клеток"
        instructions="H открывает и закрывает эту справку. R сбрасывает вид, G ставит симуляцию на паузу, S включает авто-вращение, D переключает объёмный и плоский вид. Левая кнопка мыши вращает сцену, правая рисует живые клетки, средняя перемещает, колесо меняет масштаб. На сенсорном экране перетаскивание одним пальцем вращает сцену, щипок двумя пальцами меняет масштаб, движение двух пальцев перемещает сцену."
      />
      <button
        type="button"
        className={styles.helpHint}
        ref={helpButtonRef}
        aria-haspopup="dialog"
        onClick={() => {
          setHelpOpen(true)
        }}
        lang="en"
      >
        Press &quot;H&quot; for help
      </button>
      {helpOpen && (
        <div
          className={styles.helpOverlay}
          role="dialog"
          aria-modal="true"
          aria-label="Controls"
          aria-describedby="gol-help-hint"
          tabIndex={-1}
          ref={helpDialogRef}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeHelp()
          }}
        >
          <div className={styles.helpWindow} lang="en">
            <p id="gol-help-hint" className={styles.helpHintText}>
              Press Escape to close this help.
            </p>
            <dl>
              <dt>Left mouse drag</dt>
              <dd>Rotate the torus (pan in flat view)</dd>
              <dt>Right mouse drag</dt>
              <dd>Draw living cells</dd>
              <dt>Middle mouse drag</dt>
              <dd>Pan the view</dd>
              <dt>Mouse wheel</dt>
              <dd>Zoom in / out</dd>
              <dt>Touch drag</dt>
              <dd>Rotate the torus (pan in flat view)</dd>
              <dt>Two-finger pinch</dt>
              <dd>Zoom in / out (move both fingers to pan)</dd>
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
