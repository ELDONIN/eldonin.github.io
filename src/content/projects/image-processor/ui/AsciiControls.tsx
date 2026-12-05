'use client'

import type { AsciiOrientation, AsciiParams } from '../lib/types'
import { Select } from './Select'
import { Slider } from './Slider'
import styles from '../index.module.css'

const ORIENTATION_OPTIONS: readonly { readonly value: AsciiOrientation; readonly label: string }[] =
  [
    { value: 'vertical', label: 'Vertical' },
    { value: 'horizontal', label: 'Horizontal' },
  ]

interface AsciiControlsProps {
  readonly params: AsciiParams
  readonly onChange: (patch: Partial<AsciiParams>) => void
}

export function AsciiControls({ params, onChange }: AsciiControlsProps) {
  return (
    <div className={styles.controls}>
      <Slider
        label="Cell"
        min={6}
        max={32}
        step={1}
        value={params.cell}
        display={`${String(params.cell)} px`}
        onChange={(cell) => {
          onChange({ cell })
        }}
      />
      <Select
        label="Direction"
        value={params.orientation}
        options={ORIENTATION_OPTIONS}
        onChange={(orientation) => {
          onChange({ orientation })
        }}
      />
      <p className={styles.note}>
        Vertical keeps the glyph upright. Horizontal makes wide cells and turns the glyph 90°; the
        image itself stays in place. The .txt file is plain text.
      </p>
    </div>
  )
}
