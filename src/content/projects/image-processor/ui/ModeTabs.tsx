'use client'

import { cx } from '@/shared/lib/cx'
import type { Mode } from '../lib/types'
import styles from '../index.module.css'

const MODES: readonly { readonly id: Mode; readonly label: string }[] = [
  { id: 'dither', label: 'Dither' },
  { id: 'halftone', label: 'Halftone' },
  { id: 'ascii', label: 'ASCII' },
]

interface ModeTabsProps {
  readonly mode: Mode
  readonly onChange: (mode: Mode) => void
}

export function ModeTabs({ mode, onChange }: ModeTabsProps) {
  return (
    <div className={styles.tabs} role="group" aria-label="Effect">
      {MODES.map((item) => (
        <button
          key={item.id}
          type="button"
          className={cx(styles.tab, mode === item.id && styles.tabActive)}
          aria-pressed={mode === item.id}
          onClick={() => {
            onChange(item.id)
          }}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}
