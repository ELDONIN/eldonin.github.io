import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = process.cwd()
const SRC = path.join(ROOT, 'src')

function walk(dir: string): string[] {
  const result: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) result.push(...walk(full))
    else if (/\.(ts|tsx)$/.test(entry.name) && !/\.(test|spec)\.(ts|tsx)$/.test(entry.name)) {
      result.push(full)
    }
  }
  return result
}

function layerOf(file: string): string | null {
  const rel = path.relative(SRC, file).split(path.sep).join('/')
  if (rel === 'app' || rel.startsWith('app/')) return 'app'
  if (rel === 'shared' || rel.startsWith('shared/')) return 'shared'
  if (rel.startsWith('features/')) {
    const name = rel.split('/')[1]
    return name ? `features/${name}` : 'features'
  }
  if (rel.startsWith('content/projects/')) {
    const slug = rel.split('/')[2]
    return slug ? `content/projects/${slug}` : 'content/projects'
  }
  if (rel.startsWith('content/widgets/')) {
    const slug = rel.split('/')[2]
    return slug ? `content/widgets/${slug}` : 'content/widgets'
  }
  if (rel === 'content' || rel.startsWith('content/')) return 'content'
  return null
}

function targetLayer(spec: string, from: string): string | null {
  let resolved: string
  if (spec.startsWith('@/')) resolved = path.join(SRC, spec.slice(2))
  else if (spec.startsWith('.')) resolved = path.resolve(path.dirname(from), spec)
  else return null
  return layerOf(resolved)
}

function isAllowed(from: string, to: string): boolean {
  if (from === to) return true
  if (from === 'app') return true
  if (from === 'shared') return to === 'shared'
  if (from.startsWith('features/')) return to === 'shared' || to === from
  if (from === 'content') {
    return (
      to === 'content' || to.startsWith('content/') || to === 'shared' || to.startsWith('features/')
    )
  }
  if (from.startsWith('content/projects/')) return to === 'shared' || to === from
  if (from.startsWith('content/widgets/')) return to === 'shared' || to === from
  return false
}

function importsOf(file: string): string[] {
  const source = readFileSync(file, 'utf8')
  const specs: string[] = []
  for (const match of source.matchAll(
    /(?:import|export)\s+(?:type\s+)?(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g,
  )) {
    const spec = match[1]
    if (spec) specs.push(spec)
  }
  for (const match of source.matchAll(/import\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    const spec = match[1]
    if (spec) specs.push(spec)
  }
  return specs
}

describe('границы слоёв', () => {
  it('нижние слои не импортируют верхние', () => {
    const violations: string[] = []
    for (const file of walk(SRC)) {
      const from = layerOf(file)
      if (!from) continue
      for (const spec of importsOf(file)) {
        const to = targetLayer(spec, file)
        if (!to) continue
        if (!isAllowed(from, to)) {
          violations.push(`${path.relative(ROOT, file)}: ${from} → ${to} (${spec})`)
        }
      }
    }
    expect(violations).toEqual([])
  })
})

/** Сторонние npm-пакеты, разрешённые проектам и виджетам (docs/ARCHITECTURE.md). */
const ALLOWED_PACKAGES = new Set(['@jsquash/webp', 'leaflet', 'react', 'react-dom'])

function packageNameOf(spec: string): string {
  const parts = spec.split('/')
  return spec.startsWith('@') ? parts.slice(0, 2).join('/') : (parts[0] ?? spec)
}

describe('сторонние пакеты в проектах и виджетах', () => {
  it('импортируются только пакеты из allowlist', () => {
    const violations: string[] = []
    for (const file of walk(SRC)) {
      const from = layerOf(file)
      if (!from) continue
      if (!from.startsWith('content/projects/') && !from.startsWith('content/widgets/')) continue
      for (const spec of importsOf(file)) {
        if (spec.startsWith('.') || spec.startsWith('@/')) continue
        if (!ALLOWED_PACKAGES.has(packageNameOf(spec))) {
          violations.push(`${path.relative(ROOT, file)}: ${spec}`)
        }
      }
    }
    expect(violations).toEqual([])
  })
})
