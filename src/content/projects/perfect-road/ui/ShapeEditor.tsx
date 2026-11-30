'use client'

import { useCallback, useMemo, useRef, useState, type PointerEvent } from 'react'
import { cx } from '@/shared/lib/cx'
import { nearestSpokeIndex } from '../lib/editor'
import { MAX_SPOKE, TAU, horizontalReach, maxRadius, outline, type WheelShape } from '../lib/wheel'
import { pathFromPoints } from './svg'
import styles from '../index.module.css'

interface ShapeEditorProps {
  readonly shape: WheelShape
  /** Новая длина спицы: индекс и радиус в единицах номинального радиуса. */
  readonly onSpoke: (index: number, value: number) => void
}

/** Нажатие берёт ближайшую точку, если она ближе этого радиуса (мировые единицы). */
const GRAB_RADIUS = 0.24
/** Пустой список спиц для не-кастомных форм: стабильная ссылка для зависимостей. */
const NO_SPOKES: readonly number[] = []

/**
 * Превью колеса. Для кастомной формы — редактор: точки на ободе, которые
 * тянутся мышью или пальцем. Захват идёт по ближайшей точке, поэтому
 * перекрывающиеся зоны не мешают: промахнуться «в соседку» нельзя.
 */
export function ShapeEditor({ shape, onSpoke }: ShapeEditorProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const dragging = useRef<number | null>(null)
  const [activeIndex, setActiveIndex] = useState<number | null>(null)

  const custom = shape.kind === 'custom' ? shape : null

  const geometry = useMemo(() => {
    const height = maxRadius(shape)
    const reach = horizontalReach(shape)
    const half = custom ? MAX_SPOKE * 1.06 : Math.max(reach, height) * 1.18
    return { path: pathFromPoints(outline(shape), true), height, half }
  }, [shape, custom])

  const { height, half } = geometry
  const viewBox = [-half, -half, half * 2, half * 2].map((value) => value.toFixed(3)).join(' ')
  const spokes = custom ? custom.spokes : NO_SPOKES
  const dotRadius = Math.max(half * 0.035, 0.025)

  /** Координата указателя в системе превью (мировые единицы). */
  const pointerAt = useCallback((clientX: number, clientY: number): DOMPoint | null => {
    const matrix = svgRef.current?.getScreenCTM()
    if (!matrix) return null
    return new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse())
  }, [])

  const nearestSpoke = useCallback(
    (point: DOMPoint): number | null => nearestSpokeIndex(spokes, point, GRAB_RADIUS),
    [spokes],
  )

  const handlePointerDown = (event: PointerEvent<SVGSVGElement>): void => {
    if (!custom) return
    const point = pointerAt(event.clientX, event.clientY)
    if (!point) return
    const index = nearestSpoke(point)
    if (index === null) return

    dragging.current = index
    setActiveIndex(index)
    event.currentTarget.setPointerCapture(event.pointerId)
    event.preventDefault()
  }

  const handlePointerMove = (event: PointerEvent<SVGSVGElement>): void => {
    const index = dragging.current
    if (index === null) return
    const point = pointerAt(event.clientX, event.clientY)
    if (!point) return
    onSpoke(index, Math.hypot(point.x, point.y))
  }

  const handlePointerEnd = (event: PointerEvent<SVGSVGElement>): void => {
    dragging.current = null
    setActiveIndex(null)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  return (
    <div className={styles.preview}>
      <svg
        ref={svgRef}
        className={cx(styles.previewSvg, custom && styles.previewInteractive)}
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={
          custom ? 'Custom wheel shape: drag the dots on the rim to reshape it' : undefined
        }
        aria-hidden={custom ? undefined : true}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onLostPointerCapture={handlePointerEnd}
      >
        {/* Внутри группы — математические координаты (y вверх). */}
        <g transform="scale(1 -1)">
          {/* Прозрачная подложка: pointerdown ловится по всей области превью. */}
          <rect
            className={styles.previewSurface}
            x={-half}
            y={-half}
            width={half * 2}
            height={half * 2}
          />
          <path className={styles.rim} d={geometry.path} />
          <circle className={styles.hub} r={Math.max(height * 0.04, 0.02)} />

          {custom
            ? spokes.map((spoke, index) => {
                const angle = (index / spokes.length) * TAU
                return (
                  <circle
                    key={index}
                    className={cx(styles.handle, activeIndex === index && styles.handleActive)}
                    cx={spoke * Math.cos(angle)}
                    cy={spoke * Math.sin(angle)}
                    r={dotRadius}
                  />
                )
              })
            : null}
        </g>
      </svg>
      {custom ? (
        <p className={styles.editorHint} lang="en">
          Drag the dots on the rim to shape the wheel.
        </p>
      ) : null}
    </div>
  )
}
