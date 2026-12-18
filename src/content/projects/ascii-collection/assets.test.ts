import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = process.cwd()
const PUBLIC = path.join(ROOT, 'public')
const PROJECT = path.join('projects', 'ascii-collection')
const CSS = readFileSync(
  path.join(ROOT, 'src/content/projects/ascii-collection/index.module.css'),
  'utf8',
)

function assetRefs(): string[] {
  return [...CSS.matchAll(/url\('(\/projects\/ascii-collection\/[^']+)'\)/g)].map(
    (match) => match[1] ?? '',
  )
}

function readAsset(name: string): Buffer {
  return readFileSync(path.join(PUBLIC, PROJECT, name))
}

describe('ассеты ASCII Collection', () => {
  it('все URL из CSS-модуля существуют в public/', () => {
    const refs = assetRefs()
    expect(refs.length).toBeGreaterThan(0)
    for (const ref of refs) {
      expect(existsSync(path.join(PUBLIC, ref.replace(/^\//, ''))), ref).toBe(true)
    }
  })

  it('скрытый measure-спан привязан к корню блока и не растягивает документ', () => {
    const root = /\.root\s*\{([^}]*)\}/.exec(CSS)?.[1] ?? ''
    const measure = /\.measure\s*\{([^}]*)\}/.exec(CSS)?.[1] ?? ''
    expect(root).toContain('position: relative')
    expect(root).toContain('overflow: hidden')
    expect(measure).toContain('position: absolute')
    expect(measure).toContain('top: 0')
    expect(measure).toContain('left: 0')
  })

  it('CSS использует проектные переменные пиксельного курсора', () => {
    expect(CSS).toContain('--ascii-cursor-default:')
    expect(CSS).toContain('--ascii-cursor-pointer:')
    expect(CSS).toContain('--ascii-cursor-wait:')
    expect(CSS).toContain('--ascii-cursor-grab:')
    expect(CSS).toContain('cursor: var(--ascii-cursor-default)')
    expect(CSS).toMatch(/cursor-default\.svg'\)\s+9\s+6/)
    expect(CSS).toMatch(/cursor-pointer\.svg'\)\s+12\s+5/)
    expect(CSS).toMatch(/cursor-wait\.svg'\)\s+15\s+16/)
    expect(CSS).toMatch(/cursor-grab\.svg'\)\s+16\s+16/)
  })

  it('в папке остались только используемые курсоры', () => {
    const files = readdirSync(path.join(PUBLIC, PROJECT))
      .filter((file) => file.startsWith('cursor-'))
      .sort()
    expect(files).toEqual([
      'cursor-default.png',
      'cursor-default.svg',
      'cursor-grab.png',
      'cursor-grab.svg',
      'cursor-pointer.png',
      'cursor-pointer.svg',
      'cursor-wait.png',
      'cursor-wait.svg',
    ])
  })

  it('все оставшиеся курсоры существуют и имеют PNG 32×32', () => {
    const names = ['default', 'pointer', 'wait', 'grab']
    for (const name of names) {
      for (const extension of ['png', 'svg']) {
        expect(existsSync(path.join(PUBLIC, PROJECT, `cursor-${name}.${extension}`))).toBe(true)
      }
      const buffer = readAsset(`cursor-${name}.png`)
      expect([...buffer.subarray(0, 8)], name).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
      expect(buffer.readUInt32BE(16), name).toBe(32)
      expect(buffer.readUInt32BE(20), name).toBe(32)
    }
  })

  it('курсорные SVG задают 32×32, белый курсор и чёрный контур', () => {
    const names = ['default', 'pointer', 'wait', 'grab']
    const svgs = names.map((name) => readAsset(`cursor-${name}.svg`).toString('utf8'))
    for (const [index, svg] of svgs.entries()) {
      const name = names[index]
      expect(svg, name).toContain('viewBox="0 0 32 32"')
      expect(svg, name).toContain('shape-rendering="crispEdges"')
      expect(svg, name).toContain('fill="#000000"')
      if (['default', 'pointer', 'wait', 'grab'].includes(name ?? '')) {
        expect(svg, name).toContain('fill="#ffffff"')
      }
    }
    expect(new Set(svgs).size).toBe(4)
  })
})
