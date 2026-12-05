'use client'

import { useId } from 'react'
import styles from '../index.module.css'

interface SliderProps {
  readonly label: string
  readonly min: number
  readonly max: number
  readonly step: number
  readonly value: number
  readonly display?: string
  readonly onChange: (value: number) => void
}

export function Slider({ label, min, max, step, value, display, onChange }: SliderProps) {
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
        {display ?? String(value)}
      </output>
    </div>
  )
}
