'use client'

import type { ChangeEvent } from 'react'
import { cx } from '@/shared/lib/cx'
import { SAMPLES, type SampleId } from '../lib/samples'
import styles from '../index.module.css'

interface SourceBarProps {
  readonly sample: SampleId | 'file'
  readonly sourceName: string | null
  readonly dimensions: string
  readonly loading: boolean
  readonly onSample: (id: SampleId) => void
  readonly onFile: (file: File) => void
}

export function SourceBar({
  sample,
  sourceName,
  dimensions,
  loading,
  onSample,
  onFile,
}: SourceBarProps) {
  const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0]
    if (file) onFile(file)
    event.target.value = ''
  }

  return (
    <div className={styles.source}>
      <div className={styles.samples} role="group" aria-label="Sample image">
        {SAMPLES.map((item) => (
          <button
            key={item.id}
            type="button"
            className={cx(styles.sample, sample === item.id && styles.sampleActive)}
            aria-pressed={sample === item.id}
            onClick={() => {
              onSample(item.id)
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      <label className={styles.fileButton}>
        {loading ? 'Loading…' : 'Open image'}
        <input
          className={styles.fileInput}
          type="file"
          accept="image/*"
          onChange={handleChange}
          disabled={loading}
        />
      </label>

      <p className={styles.sourceMeta}>
        {sourceName ?? 'Sample'} · {dimensions}
      </p>
    </div>
  )
}
