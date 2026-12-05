'use client'

import type { DitherAlgorithm, DitherParams } from '../lib/types'
import { Checkbox } from './Checkbox'
import { Select } from './Select'
import { Slider } from './Slider'
import styles from '../index.module.css'

const ALGORITHMS: readonly { readonly value: DitherAlgorithm; readonly label: string }[] = [
  { value: 'floyd-steinberg', label: 'Floyd–Steinberg' },
  { value: 'atkinson', label: 'Atkinson' },
  { value: 'jarvis', label: 'Jarvis–Judice–Ninke' },
  { value: 'stucki', label: 'Stucki' },
  { value: 'sierra-lite', label: 'Sierra Lite' },
  { value: 'bayer-2', label: 'Bayer 2×2' },
  { value: 'bayer-4', label: 'Bayer 4×4' },
  { value: 'bayer-8', label: 'Bayer 8×8' },
  { value: 'noise', label: 'Noise' },
  { value: 'none', label: 'None (quantize)' },
]

interface DitherControlsProps {
  readonly params: DitherParams
  readonly onChange: (patch: Partial<DitherParams>) => void
}

export function DitherControls({ params, onChange }: DitherControlsProps) {
  return (
    <div className={styles.controls}>
      <Select
        label="Algorithm"
        value={params.algorithm}
        options={ALGORITHMS}
        onChange={(algorithm) => {
          onChange({ algorithm })
        }}
      />

      <Slider
        label="Colors"
        min={2}
        max={32}
        step={1}
        value={params.colors}
        onChange={(colors) => {
          onChange({ colors })
        }}
      />

      <Checkbox
        label="Black & white"
        checked={params.grayscale}
        onChange={(grayscale) => {
          onChange({ grayscale })
        }}
      />

      <p className={styles.note}>
        {params.grayscale
          ? `${String(params.colors)} gray levels, black to white.`
          : `${String(params.colors)} colors taken from the image.`}
      </p>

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

      {params.grayscale ? (
        <Slider
          label="Threshold"
          min={0}
          max={255}
          step={1}
          value={params.threshold}
          onChange={(threshold) => {
            onChange({ threshold })
          }}
        />
      ) : null}

      <Slider
        label="Pixel scale"
        min={1}
        max={8}
        step={1}
        value={params.scale}
        display={`${String(params.scale)}×`}
        onChange={(scale) => {
          onChange({ scale })
        }}
      />
    </div>
  )
}
