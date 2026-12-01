'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { computeBufferSize } from '@/shared/lib/host/size'
import { useActive } from '@/shared/lib/host/useActive'
import { useElementSize } from '@/shared/lib/host/useElementSize'
import { VisuallyHidden } from '@/shared/ui/VisuallyHidden/VisuallyHidden'
import styles from './CanvasHost.module.css'

export interface HostSize {
  width: number
  height: number
  dpr: number
}

export interface HostControls {
  readonly reducedMotion: boolean
  requestFrame(): void
}

export interface Sketch {
  resize(size: HostSize): void
  frame(time: number, delta: number): void
  dispose(): void
}

export type SketchFactory = (canvas: HTMLCanvasElement, host: HostControls) => Sketch

interface CanvasHostProps {
  create: SketchFactory
  /** Доступное имя холста: что показывает проект. */
  label: string
  /** Текстовое описание и управление для скринридера (docs/PROJECTS.md §6). */
  instructions: string
}

/** Создаёт <canvas> на всю область, следит за размером, DPR и крутит rAF. */
export function CanvasHost({ create, label, instructions }: CanvasHostProps) {
  const hintId = useId()
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { width, height } = useElementSize(containerRef)
  const active = useActive(containerRef)
  const sketchRef = useRef<Sketch | null>(null)
  const reducedMotionRef = useRef(false)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [dpr, setDpr] = useState(1)
  const [contextLost, setContextLost] = useState(false)
  // Растёт после восстановления WebGL-контекста: sketch пересоздаётся заново.
  const [generation, setGeneration] = useState(0)

  // Настройку можно переключить на лету — слушаем matchMedia, а не только старт.
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => {
      reducedMotionRef.current = query.matches
      setReducedMotion(query.matches)
    }
    update()
    query.addEventListener('change', update)
    return () => {
      query.removeEventListener('change', update)
    }
  }, [])

  // DPR меняется при переносе окна на другой монитор, даже если размеры не изменились.
  useEffect(() => {
    let query: MediaQueryList | null = null
    const update = () => {
      const next = window.devicePixelRatio || 1
      setDpr(next)
      query?.removeEventListener('change', update)
      query = window.matchMedia(`(resolution: ${String(next)}dppx)`)
      query.addEventListener('change', update)
    }
    update()
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('resize', update)
      query?.removeEventListener('change', update)
    }
  }, [])

  // Потеря контекста: останавливаем кадры и ждём восстановления, затем пересоздаём sketch.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const onLost = (event: Event) => {
      event.preventDefault()
      setContextLost(true)
    }
    const onRestored = () => {
      setContextLost(false)
      setGeneration((value) => value + 1)
    }
    canvas.addEventListener('webglcontextlost', onLost)
    canvas.addEventListener('webglcontextrestored', onRestored)
    return () => {
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
    }
  }, [])

  // Создание/уничтожение sketch.
  useEffect(() => {
    if (contextLost) return
    const canvas = canvasRef.current
    if (!canvas) return
    reducedMotionRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const controls: HostControls = {
      get reducedMotion() {
        return reducedMotionRef.current
      },
      requestFrame() {
        if (reducedMotionRef.current) sketchRef.current?.frame(performance.now(), 0)
      },
    }

    const sketch = create(canvas, controls)
    sketchRef.current = sketch

    return () => {
      sketchRef.current = null
      sketch.dispose()
    }
  }, [create, contextLost, generation])

  // Размер буфера + resize (до первого кадра и при каждом изменении размера или DPR).
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    // Первый прогон бывает с нулевыми размерами — ждём ResizeObserver.
    if (width === 0 || height === 0) return
    const size = computeBufferSize(width, height, dpr)
    canvas.width = size.width
    canvas.height = size.height
    const sketch = sketchRef.current
    if (sketch) {
      sketch.resize({ width, height, dpr: size.dpr })
      if (reducedMotionRef.current) sketch.frame(performance.now(), 0)
    }
    // generation: после пересоздания sketch нужно снова сообщить ему размер.
  }, [width, height, dpr, generation, contextLost])

  // Кадры: rAF-цикл, пока блок виден и анимация разрешена.
  useEffect(() => {
    if (!active || contextLost) return

    if (reducedMotion) {
      sketchRef.current?.frame(performance.now(), 0)
      return
    }

    let rafId = 0
    let last = performance.now()
    let first = true
    const tick = (time: number) => {
      const sketch = sketchRef.current
      const delta = first ? 0 : time - last
      first = false
      last = time
      sketch?.frame(time, delta)
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(rafId)
    }
  }, [active, reducedMotion, contextLost])

  return (
    <div ref={containerRef} className={styles.host}>
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        role="img"
        aria-label={label}
        aria-describedby={hintId}
      />
      <VisuallyHidden as="p" id={hintId}>
        {instructions}
      </VisuallyHidden>
    </div>
  )
}
