'use client'

import { useEffect, useId, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { cx } from '@/shared/lib/cx'
import { computeBufferSize } from '@/shared/lib/host/size'
import { useElementSize } from '@/shared/lib/host/useElementSize'
import { VisuallyHidden } from '@/shared/ui/VisuallyHidden/VisuallyHidden'
import type { RgbaImage } from '../lib/types'
import {
  clampView,
  fitScale,
  INITIAL_VIEW,
  MAX_ZOOM,
  MIN_ZOOM,
  panBy,
  zoomAtPoint,
  type ViewState,
} from '../lib/view'
import styles from '../index.module.css'

interface PreviewProps {
  readonly image: RgbaImage | null
  readonly label: string
  readonly instructions: string
  /** Меняется при выборе нового файла/демо: сбрасывает зум и панораму. */
  readonly resetToken: number
}

interface DragState {
  readonly pointerId: number
  x: number
  y: number
}

export function Preview({ image, label, instructions, resetToken }: PreviewProps) {
  const hintId = useId()
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sourceRef = useRef<{ canvas: HTMLCanvasElement; image: RgbaImage } | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const { width, height } = useElementSize(containerRef)
  const [view, setView] = useState<ViewState>(INITIAL_VIEW)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    setView(INITIAL_VIEW)
  }, [resetToken])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || width === 0 || height === 0) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const buffer = computeBufferSize(width, height, dpr)
    canvas.width = buffer.width
    canvas.height = buffer.height

    const context = canvas.getContext('2d')
    if (!context) return

    context.setTransform(buffer.dpr, 0, 0, buffer.dpr, 0, 0)
    context.clearRect(0, 0, width, height)
    if (!image) {
      sourceRef.current = null
      return
    }

    let source = sourceRef.current
    if (!source || source.image !== image) {
      const offscreen = document.createElement('canvas')
      offscreen.width = image.width
      offscreen.height = image.height
      const offscreenContext = offscreen.getContext('2d')
      if (!offscreenContext) return
      const pixels = new Uint8ClampedArray(image.data)
      offscreenContext.putImageData(new ImageData(pixels, image.width, image.height), 0, 0)
      source = { canvas: offscreen, image }
      sourceRef.current = source
    }

    const safe = clampView(view, { width, height }, image)
    const scale = fitScale(width, height, image.width, image.height) * safe.zoom
    const drawWidth = image.width * scale
    const drawHeight = image.height * scale
    const left = (width - drawWidth) / 2 + safe.panX
    const top = (height - drawHeight) / 2 + safe.panY

    context.imageSmoothingEnabled = false
    context.drawImage(source.canvas, left, top, drawWidth, drawHeight)
  }, [image, width, height, view])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const handleWheel = (event: WheelEvent): void => {
      if (!image) return
      event.preventDefault()
      const rect = canvas.getBoundingClientRect()
      const point = { x: event.clientX - rect.left, y: event.clientY - rect.top }
      const factor = Math.exp(-event.deltaY * 0.0015)
      setView((current) => zoomAtPoint(current, factor, point, { width, height }, image))
    }

    canvas.addEventListener('wheel', handleWheel, { passive: false })
    return () => {
      canvas.removeEventListener('wheel', handleWheel)
    }
  }, [image, width, height])

  const zoomBy = (factor: number): void => {
    if (!image) return
    setView((current) =>
      zoomAtPoint(current, factor, { x: width / 2, y: height / 2 }, { width, height }, image),
    )
  }

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>): void => {
    if (!image) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY }
    setDragging(true)
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>): void => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId || !image) return
    const dx = event.clientX - drag.x
    const dy = event.clientY - drag.y
    drag.x = event.clientX
    drag.y = event.clientY
    setView((current) => panBy(current, dx, dy, { width, height }, image))
  }

  const endDrag = (event: ReactPointerEvent<HTMLCanvasElement>): void => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    dragRef.current = null
    setDragging(false)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  return (
    <div ref={containerRef} className={styles.canvasWrap}>
      <canvas
        ref={canvasRef}
        className={cx(
          styles.canvas,
          view.zoom > 1 && styles.canvasZoom,
          dragging && styles.canvasDragging,
        )}
        role="img"
        aria-label={label}
        aria-describedby={hintId}
        draggable={false}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
      />
      <div className={styles.viewControls} lang="en">
        <button
          type="button"
          className={styles.viewButton}
          aria-label="Zoom out"
          onClick={() => {
            zoomBy(0.8)
          }}
          disabled={image === null || view.zoom <= MIN_ZOOM}
        >
          −
        </button>
        <button
          type="button"
          className={styles.viewButton}
          onClick={() => {
            setView(INITIAL_VIEW)
          }}
          disabled={
            image === null || (view.zoom === MIN_ZOOM && view.panX === 0 && view.panY === 0)
          }
        >
          Fit
        </button>
        <button
          type="button"
          className={styles.viewButton}
          aria-label="Zoom in"
          onClick={() => {
            zoomBy(1.25)
          }}
          disabled={image === null || view.zoom >= MAX_ZOOM}
        >
          +
        </button>
      </div>
      <VisuallyHidden as="p" id={hintId}>
        {instructions}
      </VisuallyHidden>
      {image === null ? <p className={styles.stageNote}>Preparing preview…</p> : null}
    </div>
  )
}
