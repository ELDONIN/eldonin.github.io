import type { Point } from '../lib/wheel'

/**
 * SVG-путь по точкам. Сцена и редактор работают в математических координатах
 * (y вверх) и кладут содержимое в группу `scale(1, -1)`, поэтому знак не меняется.
 */
export function pathFromPoints(points: readonly Point[], close: boolean): string {
  const commands: string[] = []
  for (const [index, point] of points.entries()) {
    const command = index === 0 ? 'M' : 'L'
    commands.push(`${command}${point.x.toFixed(4)} ${point.y.toFixed(4)}`)
  }
  if (close) commands.push('Z')
  return commands.join(' ')
}

/** Замкнутая область под поверхностью дороги: заливка «земли». */
export function groundPath(points: readonly Point[], baseline: number): string {
  const first = points[0]
  const last = points.at(-1)
  if (!first || !last) return ''

  const floor = baseline.toFixed(4)
  return `${pathFromPoints(points, false)} L${last.x.toFixed(4)} ${floor} L${first.x.toFixed(4)} ${floor} Z`
}
