import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

type Tokens = Record<string, string>

function tokensOf(block: string): Tokens {
  const tokens: Tokens = {}
  for (const match of block.matchAll(/--([a-z-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    const name = match[1]
    const value = match[2]
    if (name && value) tokens[name] = value
  }
  return tokens
}

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((index) => {
    const channel = Number.parseInt(hex.slice(index, index + 2), 16) / 255
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const css = readFileSync(path.join(process.cwd(), 'src/app/globals.css'), 'utf8')

function block(selector: string): string {
  const start = css.indexOf(`${selector} {`)
  expect(start, selector).toBeGreaterThanOrEqual(0)
  return css.slice(start, css.indexOf('}', start))
}

const dark = tokensOf(block(':root'))
const light = tokensOf(block(":root[data-theme='light']"))

/** Обычный текст (16px) требует контраста не ниже 4.5:1 по WCAG AA. */
const pairs = [
  ['fg', 'bg'],
  ['muted', 'bg'],
  ['accent', 'bg'],
  ['accent', 'code-bg'],
] as const

describe('контраст токенов темы', () => {
  for (const [name, tokens] of [
    ['тёмная', dark],
    ['светлая', light],
  ] as const) {
    it(`${name}: основные пары не ниже 4.5:1`, () => {
      for (const [foreground, background] of pairs) {
        const fg = tokens[foreground]
        const bg = tokens[background]
        expect(fg, `${name}: --${foreground}`).toMatch(/^#[0-9a-f]{6}$/i)
        expect(bg, `${name}: --${background}`).toMatch(/^#[0-9a-f]{6}$/i)
        if (!fg || !bg) continue
        expect(
          contrast(fg, bg),
          `${name}: --${foreground} на --${background}`,
        ).toBeGreaterThanOrEqual(4.5)
      }
    })
  }
})
