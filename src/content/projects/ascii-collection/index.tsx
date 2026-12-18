'use client'

import {
  type CSSProperties,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { useAnimationFrame } from '@/shared/lib/host/useAnimationFrame'
import { useElementSize } from '@/shared/lib/host/useElementSize'
import { useGlobalKeys } from '@/shared/lib/host/useGlobalKeys'
import { useVisible } from '@/shared/lib/host/useVisible'
import { VisuallyHidden } from '@/shared/ui/VisuallyHidden/VisuallyHidden'
import { FONT_CHAR_HEIGHT, resolveCellFontSize } from './core'
import { createAsciiEngine, type AsciiEngine } from './engine'
import { TerminalView } from './ui/TerminalView'
import type { CursorKind, ProgramOutput } from './types'
import styles from './index.module.css'

const EMPTY_SCREEN: ProgramOutput = { kind: 'text', lines: [] }
const NOOP_SUBSCRIBE = (): (() => void) => () => {}
// Пиксельные курсоры живут в CSS-переменных .root; фолбэк — обычный системный курсор.
const CURSOR_STYLES: Record<CursorKind, string> = {
  default: 'var(--ascii-cursor-default, default)',
  pointer: 'var(--ascii-cursor-pointer, pointer)',
  grab: 'var(--ascii-cursor-grab, grab)',
}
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
  const shellRef = useRef<HTMLDivElement>(null)
  const terminalRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<HTMLSpanElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { width, height } = useElementSize(terminalRef)
  const [fontReady, setFontReady] = useState(false)
  const [cellFontSize, setCellFontSize] = useState(FONT_CHAR_HEIGHT)
  const [engine, setEngine] = useState<AsciiEngine | null>(null)
  const [cursor, setCursor] = useState<CursorKind>('default')
  const visible = useVisible(rootRef)
  const reducedMotionRef = useRef(false)

  useEffect(() => {
    let cancelled = false
    void loadFont().then(() => {
      if (!cancelled) setFontReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  // prefers-reduced-motion может переключиться на лету: движок спрашивает флаг
  // при каждом движении скролла, поэтому держим его в ref.
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = (): void => {
      reducedMotionRef.current = query.matches
    }
    update()
    query.addEventListener('change', update)
    return () => {
      query.removeEventListener('change', update)
    }
  }, [])

  // Кегль подбирается так, чтобы клетка 8x16 занимала целое число физических пикселей:
  // при дробном масштабе/зуме это убирает швы между блоками псевдографики.
  useEffect(() => {
    const update = (): void => {
      const next = resolveCellFontSize(window.devicePixelRatio)
      setCellFontSize((current) => (Math.abs(current - next) < 1e-4 ? current : next))
    }
    update()
    window.addEventListener('resize', update)
    window.visualViewport?.addEventListener('resize', update)
    return () => {
      window.removeEventListener('resize', update)
      window.visualViewport?.removeEventListener('resize', update)
    }
  }, [])

  // Сдвигаем сетку на долю пикселя, чтобы её левый верхний угол попал в целый device px.
  useEffect(() => {
    const shell = shellRef.current
    const terminal = terminalRef.current
    if (!shell || !terminal) return

    const snap = (): void => {
      const dpr = window.devicePixelRatio || 1
      const rect = shell.getBoundingClientRect()
      const dx = Math.round(rect.left * dpr) / dpr - rect.left
      const dy = Math.round(rect.top * dpr) / dpr - rect.top
      terminal.style.transform =
        dx === 0 && dy === 0 ? '' : `translate(${String(dx)}px, ${String(dy)}px)`
    }
    snap()
    window.addEventListener('resize', snap)
    window.visualViewport?.addEventListener('resize', snap)
    return () => {
      window.removeEventListener('resize', snap)
      window.visualViewport?.removeEventListener('resize', snap)
    }
  }, [width, height, cellFontSize])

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
      // Движок не трогает DOM-инпут: файл выбирается системным диалогом по его просьбе.
      onRequestStlFile: () => fileInputRef.current?.click(),
      prefersReducedMotion: () => reducedMotionRef.current,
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
  }, [engine, width, height, fontReady, cellFontSize])

  useEffect(() => {
    if (!engine) return
    const terminal = terminalRef.current
    const root = rootRef.current
    if (!terminal || !root) return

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
    // Колесо гасим на всём блоке: браузер не скроллит и не зумит страницу над проектом,
    // даже когда колесо ничего не делает (просмотр арта, игры).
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
    // Файл можно перетащить в любую точку проекта: это тот же путь, что и через диалог.
    const onDragOver = (event: DragEvent): void => {
      event.preventDefault()
    }
    const onDrop = (event: DragEvent): void => {
      event.preventDefault()
      const file = event.dataTransfer?.files[0]
      if (file) void engine.importStl(file)
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    terminal.addEventListener('pointerdown', onPointerDown)
    root.addEventListener('wheel', onWheel, { passive: false })
    terminal.addEventListener('dblclick', onDoubleClick)
    terminal.addEventListener('contextmenu', onContextMenu)
    root.addEventListener('dragover', onDragOver)
    root.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      terminal.removeEventListener('pointerdown', onPointerDown)
      root.removeEventListener('wheel', onWheel)
      terminal.removeEventListener('dblclick', onDoubleClick)
      terminal.removeEventListener('contextmenu', onContextMenu)
      root.removeEventListener('dragover', onDragOver)
      root.removeEventListener('drop', onDrop)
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
  const rootStyle = { '--ascii-font-size': `${String(cellFontSize)}px` } as CSSProperties

  return (
    <div className={styles.root} ref={rootRef} style={rootStyle}>
      <div className={styles.terminalShell} ref={shellRef}>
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
      {/* Выбор STL: инпут скрыт, движок открывает системный диалог по запросу программы. */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".stl,model/stl"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) void engine?.importStl(file)
          // Сброс значения: повторный выбор того же файла снова вызовет change.
          event.target.value = ''
        }}
      />
      <VisuallyHidden as="p" id={hintId}>
        ASCII Collection — терминал с программами: 3D-рендер, игра «Жизнь», змейка и просмотр
        ASCII-арта. Стрелки выбирают пункт меню, Enter запускает, Esc выходит из программы. Колесо
        мыши прокручивает экран, клик или тап открывает программу. В Render 3D пункт STL MODEL или
        клавиша Enter открывает выбор файла .stl, файл также можно перетащить в проект. На сенсорных
        экранах тап выбирает пункт, свайп по артам прокручивает список, а при просмотре арта тап по
        половине листает, тап по MENU возвращает в меню.
      </VisuallyHidden>
      <span className={styles.measure} ref={measureRef} aria-hidden="true">
        M
      </span>
    </div>
  )
}
