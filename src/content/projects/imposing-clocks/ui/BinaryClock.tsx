'use client'

import { useNow } from '@/shared/lib/host/useNow'
import { CLOCK_GEOMETRY } from '../lib/geometry'
import { s } from './classes'

const ROWS = [
  { id: 'hours', label: 'Hours', y: 126, values: [16, 8, 4, 2, 1] },
  { id: 'minutes', label: 'Minutes', y: 200, values: [32, 16, 8, 4, 2, 1] },
  { id: 'seconds', label: 'Seconds', y: 274, values: [32, 16, 8, 4, 2, 1] },
] as const

const LED_SPACING = 34

function BinaryRow({
  label,
  y,
  values,
  current,
}: {
  label: string
  y: number
  values: readonly number[]
  current: number
}) {
  const startX = CLOCK_GEOMETRY.center - ((values.length - 1) * LED_SPACING) / 2
  return (
    <g>
      <text x={CLOCK_GEOMETRY.center} y={y - 24} className={s('binary-row-label')}>
        {label}
      </text>
      {values.map((bit, index) => {
        const x = startX + index * LED_SPACING
        const on = (current & bit) === bit
        return (
          <g key={bit}>
            <circle
              cx={x}
              cy={y}
              r={11}
              className={on ? `${s('binary-led')} ${s('is-on')}` : s('binary-led')}
            />
            <text x={x} y={y + 26} className={s('binary-bit-label')}>
              {bit}
            </text>
          </g>
        )
      })}
    </g>
  )
}

export function BinaryClock() {
  const now = useNow(1000)
  return (
    <div className={s('clock-wrapper')}>
      <div className={s('binary-clock')}>
        <svg
          className={s('binary-clock-svg')}
          viewBox={`0 0 ${String(CLOCK_GEOMETRY.size)} ${String(CLOCK_GEOMETRY.size)}`}
          aria-hidden="true"
        >
          <circle
            className={s('binary-clock-dial')}
            cx={CLOCK_GEOMETRY.center}
            cy={CLOCK_GEOMETRY.center}
            r={CLOCK_GEOMETRY.classicOuterRadius}
          />
          {ROWS.map((row) => {
            const current =
              row.id === 'hours'
                ? now.getHours()
                : row.id === 'minutes'
                  ? now.getMinutes()
                  : now.getSeconds()
            return (
              <BinaryRow
                key={row.id}
                label={row.label}
                y={row.y}
                values={row.values}
                current={current}
              />
            )
          })}
        </svg>
      </div>
    </div>
  )
}
