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
      top: `${String(screen.topRows * 16)}px`,
      paddingLeft: `${String(screen.leftCols)}ch`,
      fontSize: `${String(16 * screen.scale)}px`,
      lineHeight: `${String(16 * screen.scale)}px`,
    }
    return (
      <div className={styles.artScreen}>
        {screen.back ? (
          <div
            className={styles.artBack}
            style={{
              width: `${String(screen.back.cols)}ch`,
              height: `${String(screen.back.rows * 16)}px`,
            }}
            aria-hidden="true"
          >
            {screen.back.label}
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
