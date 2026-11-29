'use client'

import { useEffect, useRef, useState } from 'react'
import { computeBufferSize } from '@/shared/lib/host/size'
import { useActive } from '@/shared/lib/host/useActive'
import { useElementSize } from '@/shared/lib/host/useElementSize'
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

/** Создаёт <canvas> на всю область, следит за размером и крутит rAF. */
export function CanvasHost({ create }: { create: SketchFactory }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { width, height } = useElementSize(containerRef)
  const active = useActive(containerRef)
  const sketchRef = useRef<Sketch | null>(null)
  const reducedMotionRef = useRef(false)
  const [reducedMotion, setReducedMotion] = useState(false)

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

  // Создание/уничтожение sketch.
  useEffect(() => {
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
  }, [create])

  // Размер буфера + resize (до первого кадра и при каждом изменении размера).
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    // Первый прогон бывает с нулевыми размерами — ждём ResizeObserver.
    if (width === 0 || height === 0) return
    const size = computeBufferSize(width, height, window.devicePixelRatio || 1)
    canvas.width = size.width
    canvas.height = size.height
    const sketch = sketchRef.current
    if (sketch) {
      sketch.resize({ width, height, dpr: size.dpr })
      if (reducedMotionRef.current) sketch.frame(performance.now(), 0)
    }
  }, [width, height])

  // Кадры: rAF-цикл, пока блок виден и анимация разрешена.
  useEffect(() => {
    const sketch = sketchRef.current
    if (!active || !sketch) return

    if (reducedMotion) {
      sketch.frame(performance.now(), 0)
      return
    }

    let rafId = 0
    let last = performance.now()
    let first = true
    const tick = (time: number) => {
      const delta = first ? 0 : time - last
      first = false
      last = time
      sketch.frame(time, delta)
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(rafId)
    }
  }, [active, reducedMotion])

  return (
    <div ref={containerRef} className={styles.host}>
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  )
}
