'use client'

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import { useAnimationFrame } from '@/shared/lib/host/useAnimationFrame'
import { useElementSize } from '@/shared/lib/host/useElementSize'
import { useGlobalKeys } from '@/shared/lib/host/useGlobalKeys'
import { useVisible } from '@/shared/lib/host/useVisible'
import { VisuallyHidden } from '@/shared/ui/VisuallyHidden/VisuallyHidden'
import { createAsciiEngine, type AsciiEngine } from './engine'
import { TerminalView } from './ui/TerminalView'
import type { ProgramOutput } from './types'
import styles from './index.module.css'

const EMPTY_SCREEN: ProgramOutput = { kind: 'text', lines: [] }
const NOOP_SUBSCRIBE = (): (() => void) => () => {}
// Пиксельные курсоры живут в CSS-переменных .root; фолбэк — обычный системный курсор.
const CURSOR_STYLES = {
  default: 'var(--ascii-cursor-default, default)',
  pointer: 'var(--ascii-cursor-pointer, pointer)',
} as const
const CURSOR_WAIT = 'var(--ascii-cursor-wait, wait)'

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
  const hintId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const terminalRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<HTMLSpanElement>(null)
  const { width, height } = useElementSize(terminalRef)
  const [fontReady, setFontReady] = useState(false)
  const [engine, setEngine] = useState<AsciiEngine | null>(null)
  const [cursor, setCursor] = useState<'default' | 'pointer'>('default')
  const visible = useVisible(rootRef)

  useEffect(() => {
    let cancelled = false
    void loadFont().then(() => {
      if (!cancelled) setFontReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const root = rootRef.current
    const terminal = terminalRef.current
    const measureSpan = measureRef.current
    if (!root || !terminal || !measureSpan) return

    const next = createAsciiEngine({
      root,
      terminal,
      measureSpan,
      onCursor: setCursor,
    })
    setEngine(next)
    return () => {
      next.destroy()
      setEngine(null)
    }
  }, [])

  // Размер знакоместа и сетки: после шрифта, resize и смены DPR/размера блока.
  useEffect(() => {
    const terminal = terminalRef.current
    const span = measureRef.current
    if (!terminal || !span || !engine) return

    const style = getComputedStyle(terminal)
    span.style.fontFamily = style.fontFamily
    span.style.fontSize = style.fontSize
    span.style.lineHeight = style.lineHeight

    const charRect = span.getBoundingClientRect()
    const rect = terminal.getBoundingClientRect()
    const paddingX = Number.parseFloat(style.paddingLeft) + Number.parseFloat(style.paddingRight)
    const paddingY = Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom)
    const charWidth = Math.max(1, charRect.width)
    const charHeight = Math.max(1, charRect.height)
    const contentWidth = Math.max(0, rect.width - paddingX)
    const contentHeight = Math.max(0, rect.height - paddingY)

    engine.resize(
      Math.max(1, Math.floor(contentWidth / charWidth)),
      Math.max(1, Math.floor(contentHeight / charHeight)),
      charWidth / charHeight,
    )
  }, [engine, width, height, fontReady])

  useEffect(() => {
    if (!engine) return
    const terminal = terminalRef.current
    if (!terminal) return

    const onPointerMove = (event: PointerEvent): void => {
      engine.pointerMove(event)
    }
    const onPointerUp = (event: PointerEvent): void => {
      engine.pointerUp(event)
    }
    const onPointerDown = (event: PointerEvent): void => {
      terminal.focus({ preventScroll: true })
      engine.pointerDown(event)
    }
    const onWheel = (event: WheelEvent): void => {
      event.preventDefault()
      engine.wheel(event)
    }
    const onDoubleClick = (event: MouseEvent): void => {
      engine.doubleClick(event)
    }
    const onContextMenu = (event: MouseEvent): void => {
      event.preventDefault()
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    terminal.addEventListener('pointerdown', onPointerDown)
    terminal.addEventListener('wheel', onWheel, { passive: false })
    terminal.addEventListener('dblclick', onDoubleClick)
    terminal.addEventListener('contextmenu', onContextMenu)
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      terminal.removeEventListener('pointerdown', onPointerDown)
      terminal.removeEventListener('wheel', onWheel)
      terminal.removeEventListener('dblclick', onDoubleClick)
      terminal.removeEventListener('contextmenu', onContextMenu)
    }
  }, [engine])

  // Клавиши получает только активный блок: арбитр не даёт двум проектам спорить (ADR 0011).
  useGlobalKeys(
    terminalRef,
    (event) => {
      engine?.keyDown(event)
    },
    engine !== null,
  )

  useAnimationFrame(
    (time) => {
      engine?.frame(time)
    },
    visible && engine !== null,
  )

  const subscribe = useCallback(
    (listener: () => void) => (engine ? engine.subscribe(listener) : NOOP_SUBSCRIBE()),
    [engine],
  )
  const getSnapshot = useCallback(() => engine?.getScreen() ?? EMPTY_SCREEN, [engine])
  const screen = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  const touchAction =
    screen.kind === 'art'
      ? screen.touchAction
      : screen.kind === 'grid'
        ? screen.touchAction
        : undefined
  // Пока грузится VGA-шрифт, показываем классические песочные часы.
  const cursorStyle = fontReady ? CURSOR_STYLES[cursor] : CURSOR_WAIT

  return (
    <div className={styles.root} ref={rootRef}>
      <div className={styles.terminalShell}>
        <div
          className={styles.terminal}
          ref={terminalRef}
          tabIndex={0}
          role="application"
          aria-label="ASCII Collection"
          aria-describedby={hintId}
          style={{ cursor: cursorStyle, touchAction }}
        >
          <TerminalView screen={screen} />
        </div>
      </div>
      <VisuallyHidden as="p" id={hintId}>
        ASCII Collection — терминал с программами: 3D-рендер, игра «Жизнь», змейка и просмотр
        ASCII-арта. Стрелки выбирают пункт меню, Enter запускает, Esc выходит из программы. Колесо
        мыши прокручивает экран, клик или тап открывает программу. На сенсорных экранах тап выбирает
        пункт, свайп по артам прокручивает список, а при просмотре арта тап по половине листает, тап
        по MENU возвращает в меню.
      </VisuallyHidden>
      <span className={styles.measure} ref={measureRef} aria-hidden="true">
        M
      </span>
    </div>
  )
}
