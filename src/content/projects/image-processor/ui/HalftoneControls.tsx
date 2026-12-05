'use client'

import type { HalftoneParams, HalftoneShape } from '../lib/types'
import { Select } from './Select'
import { Slider } from './Slider'
import styles from '../index.module.css'

const SHAPES: readonly { readonly value: HalftoneShape; readonly label: string }[] = [
  { value: 'circle', label: 'Circle' },
  { value: 'square', label: 'Square' },
  { value: 'diamond', label: 'Diamond' },
  { value: 'line', label: 'Line' },
]

interface HalftoneControlsProps {
  readonly params: HalftoneParams
  readonly onChange: (patch: Partial<HalftoneParams>) => void
}

export function HalftoneControls({ params, onChange }: HalftoneControlsProps) {
  return (
    <div className={styles.controls}>
      <Slider
        label="Cell"
        min={2}
        max={24}
        step={1}
        value={params.cell}
        display={`${String(params.cell)} px`}
        onChange={(cell) => {
          onChange({ cell })
        }}
      />
      <Slider
        label="Angle"
        min={0}
        max={90}
        step={1}
        value={params.angle}
        display={`${String(params.angle)}°`}
        onChange={(angle) => {
          onChange({ angle })
        }}
      />
      <Select
        label="Dot"
        value={params.shape}
        options={SHAPES}
        onChange={(shape) => {
          onChange({ shape })
        }}
      />
      <Slider
        label="Brightness"
        min={-100}
        max={100}
        step={1}
        value={params.brightness}
        onChange={(brightness) => {
          onChange({ brightness })
        }}
      />
      <Slider
        label="Contrast"
        min={-100}
        max={100}
        step={1}
        value={params.contrast}
        onChange={(contrast) => {
          onChange({ contrast })
        }}
      />
      <Slider
        label="Gamma"
        min={0.2}
        max={3}
        step={0.05}
        value={params.gamma}
        display={params.gamma.toFixed(2)}
        onChange={(gamma) => {
          onChange({ gamma })
        }}
      />
    </div>
  )
}
