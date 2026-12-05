'use client'

import type { Mode } from '../lib/types'
import styles from '../index.module.css'

interface ExportBarProps {
  readonly mode: Mode
  readonly busy: boolean
  readonly disabled: boolean
  readonly onExport: () => void
  readonly onText: () => void
}

export function ExportBar({ mode, busy, disabled, onExport, onText }: ExportBarProps) {
  return (
    <div className={styles.export}>
      <div className={styles.exportButtons}>
        <button
          type="button"
          className={styles.primary}
          onClick={onExport}
          disabled={busy || disabled}
        >
          {busy ? 'Encoding…' : 'Download WebP'}
        </button>
        {mode === 'ascii' ? (
          <button
            type="button"
            className={styles.secondary}
            onClick={onText}
            disabled={busy || disabled}
          >
            Download .txt
          </button>
        ) : null}
      </div>
      <p className={styles.note}>Lossless WebP. Output is capped at 2560 px.</p>
    </div>
  )
}
