'use client'

import type { CSSProperties } from 'react'
import type { ProgramOutput, Row, Segment } from '../types'
import styles from '../index.module.css'

function segmentClass(segment: Segment): string | undefined {
  const classes: string[] = []
  if (segment.cw && styles.cw) classes.push(styles.cw)
  if (segment.cls === 'hl' && styles.highlight) classes.push(styles.highlight)
  if (segment.cls === 'gol-cursor' && styles.cursor) classes.push(styles.cursor)
  return classes.length ? classes.join(' ') : undefined
}

function RowView({ row }: { row: Row }) {
  return (
    <div className={styles.termRow}>
      {row.segments.map((segment, index) => (
        <span key={index} className={segmentClass(segment)} style={segment.style}>
          {segment.text}
        </span>
      ))}
    </div>
  )
}

export function TerminalView({ screen }: { screen: ProgramOutput }) {
  if (screen.kind === 'text') {
    return <>{screen.lines.join('\n')}</>
  }

  if (screen.kind === 'art') {
    const artStyle: CSSProperties = {
      top: `calc(var(--ascii-font-size) * ${String(screen.topRows)})`,
      paddingLeft: `${String(screen.leftCols)}ch`,
    }
    return (
      <div className={styles.artScreen}>
        {screen.back ? (
          <div
            className={styles.artBack}
            style={{
              width: `${String(screen.back.cols)}ch`,
              height: `calc(var(--ascii-font-size) * ${String(screen.back.rows)})`,
            }}
            aria-hidden="true"
          >
            <span className={styles.artBackLabel}>{screen.back.label}</span>
          </div>
        ) : null}
        <pre className={styles.artLines} style={artStyle}>
          {screen.rows.map((row, index) => (
            <RowView key={index} row={row} />
          ))}
        </pre>
        <div className={styles.artFooter}>
          {screen.footer.map((line, index) => (
            <div key={index}>{line}</div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <>
      {screen.rows.map((row, index) => (
        <RowView key={index} row={row} />
      ))}
    </>
  )
}
