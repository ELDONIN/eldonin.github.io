'use client'

import { useId } from 'react'
import { cx } from '@/shared/lib/cx'
import { FAMILIES, type FamilyId } from '../lib/families'
import {
  MAX_EXPONENT,
  MAX_RATIO,
  MAX_SIDES,
  MIN_EXPONENT,
  MIN_RATIO,
  MIN_SIDES,
  type WheelShape,
} from '../lib/wheel'
import styles from '../index.module.css'

interface ControlsProps {
  readonly family: FamilyId
  readonly shape: WheelShape
  readonly speed: number
  readonly onFamily: (id: FamilyId) => void
  readonly onSides: (value: number) => void
  readonly onExponent: (value: number) => void
  readonly onRatio: (value: number) => void
  readonly onSpeed: (value: number) => void
}

interface SliderProps {
  readonly label: string
  readonly min: number
  readonly max: number
  readonly step: number
  readonly value: number
  readonly display: string
  readonly onChange: (value: number) => void
}

function Slider({ label, min, max, step, value, display, onChange }: SliderProps) {
  const id = useId()
  return (
    <div className={styles.field}>
      <label className={styles.fieldLabel} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className={styles.range}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => {
          onChange(Number(event.target.value))
        }}
      />
      <output className={styles.fieldValue} htmlFor={id}>
        {display}
      </output>
    </div>
  )
}

const NOTES: Record<FamilyId, string> = {
  polygon: 'Sides sets the regular polygon: the road gets catenary arcs with cusps.',
  superellipse: 'Exponent morphs an ellipse into a rounded square; ratio stretches it.',
  custom: 'Drag the spokes on the wheel: the road follows the shape you draw.',
}

export function Controls({
  family,
  shape,
  speed,
  onFamily,
  onSides,
  onExponent,
  onRatio,
  onSpeed,
}: ControlsProps) {
  return (
    <div className={styles.controls} lang="en">
      <div className={styles.families} role="group" aria-label="Wheel family">
        {FAMILIES.map((item) => (
          <button
            key={item.id}
            type="button"
            className={cx(styles.family, family === item.id && styles.familyActive)}
            aria-pressed={family === item.id}
            onClick={() => {
              onFamily(item.id)
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      <p className={styles.note}>{NOTES[family]}</p>

      {shape.kind === 'polygon' ? (
        <Slider
          label="Sides"
          min={MIN_SIDES}
          max={MAX_SIDES}
          step={1}
          value={shape.sides}
          display={String(shape.sides)}
          onChange={onSides}
        />
      ) : shape.kind === 'superellipse' ? (
        <>
          <Slider
            label="Exponent"
            min={MIN_EXPONENT}
            max={MAX_EXPONENT}
            step={0.25}
            value={shape.exponent}
            display={shape.exponent.toFixed(2)}
            onChange={onExponent}
          />
          <Slider
            label="Ratio"
            min={MIN_RATIO}
            max={MAX_RATIO}
            step={0.02}
            value={shape.ratio}
            display={shape.ratio.toFixed(2)}
            onChange={onRatio}
          />
        </>
      ) : null}

      <Slider
        label="Speed"
        min={0}
        max={2}
        step={0.25}
        value={speed}
        display={speed === 0 ? 'pause' : `${speed.toFixed(2)}×`}
        onChange={onSpeed}
      />
    </div>
  )
}
