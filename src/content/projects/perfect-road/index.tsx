'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useActive } from '@/shared/lib/host/useActive'
import { useAnimationFrame } from '@/shared/lib/host/useAnimationFrame'
import { VisuallyHidden } from '@/shared/ui/VisuallyHidden/VisuallyHidden'
import { DEFAULT_SHAPES, type FamilyId } from './lib/families'
import { buildRoad } from './lib/road'
import {
  TAU,
  customShape,
  polygonShape,
  superellipseShape,
  withSpoke,
  type WheelShape,
} from './lib/wheel'
import { Controls } from './ui/Controls'
import { RoadScene } from './ui/RoadScene'
import { ShapeEditor } from './ui/ShapeEditor'
import styles from './index.module.css'

/** Стартовый угол: у правильного многоугольника сторона смотрит вниз. */
const INITIAL_PHASE = Math.PI / 2
const TURNS_PER_SECOND = 0.3
const DEFAULT_SPEED = 1
/** Порог, ниже которого перетаскивание спицы не пересчитывает дорогу. */
const SPOKE_EPSILON = 0.005

export default function Project() {
  const rootRef = useRef<HTMLDivElement>(null)
  const active = useActive(rootRef)

  const [family, setFamily] = useState<FamilyId>('polygon')
  const [shapes, setShapes] = useState<Record<FamilyId, WheelShape>>(DEFAULT_SHAPES)
  const [speed, setSpeed] = useState(DEFAULT_SPEED)
  const [phase, setPhase] = useState(INITIAL_PHASE)
  const [reducedMotion, setReducedMotion] = useState(false)

  const shape = shapes[family]
  const profile = useMemo(() => buildRoad(shape), [shape])

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = (): void => {
      setReducedMotion(query.matches)
    }
    update()
    query.addEventListener('change', update)
    return () => {
      query.removeEventListener('change', update)
    }
  }, [])

  // Скорость 0 — пауза: отдельного состояния и кнопки нет.
  useAnimationFrame(
    (_time, delta) => {
      setPhase((current) => (current + (delta / 1000) * TURNS_PER_SECOND * speed * TAU) % TAU)
    },
    active && speed > 0,
  )

  const handleFamily = useCallback((id: FamilyId) => {
    setFamily(id)
  }, [])

  const handleSides = useCallback((value: number) => {
    setShapes((current) => ({ ...current, polygon: polygonShape(value) }))
  }, [])

  const handleExponent = useCallback((value: number) => {
    setShapes((current) => {
      const previous = current.superellipse
      const ratio = previous.kind === 'superellipse' ? previous.ratio : 1
      return { ...current, superellipse: superellipseShape(value, ratio) }
    })
  }, [])

  const handleRatio = useCallback((value: number) => {
    setShapes((current) => {
      const previous = current.superellipse
      const exponent = previous.kind === 'superellipse' ? previous.exponent : 2
      return { ...current, superellipse: superellipseShape(exponent, value) }
    })
  }, [])

  const handleSpoke = useCallback((index: number, value: number) => {
    setShapes((current) => {
      const previous = current.custom
      const custom = previous.kind === 'custom' ? previous : customShape([])
      const existing = custom.spokes[index] ?? value
      // Мелкие дрожания указателя не пересчитывают дорогу.
      if (Math.abs(existing - value) < SPOKE_EPSILON) return current
      return { ...current, custom: withSpoke(custom, index, value) }
    })
  }, [])

  const handleSpeed = useCallback((value: number) => {
    setSpeed(value)
  }, [])

  return (
    <div className={styles.root} ref={rootRef}>
      <VisuallyHidden as="h2">Perfect Road calculator</VisuallyHidden>
      <div className={styles.stage}>
        <RoadScene profile={profile} phase={phase} />
      </div>
      <aside className={styles.panel}>
        <div className={styles.controlsColumn}>
          <Controls
            family={family}
            shape={shape}
            speed={speed}
            onFamily={handleFamily}
            onSides={handleSides}
            onExponent={handleExponent}
            onRatio={handleRatio}
            onSpeed={handleSpeed}
          />
        </div>
        <div className={styles.editorColumn}>
          <ShapeEditor shape={shape} onSpoke={handleSpoke} />
        </div>
        {reducedMotion ? (
          <p className={styles.hint} lang="en">
            Animation off: reduced motion is on.
          </p>
        ) : null}
      </aside>
    </div>
  )
}
