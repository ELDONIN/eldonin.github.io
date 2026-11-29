import { describe, expect, it } from 'vitest'
import { highlightCode } from './highlight'

describe('highlightCode', () => {
  it('оставляет в разметке обе темы — переключает их тема сайта', async () => {
    const html = await highlightCode('const a = 1', 'ts')
    expect(html).toContain('--shiki-light')
    expect(html).toContain('--shiki-dark')
  })

  it('не подставляет inline цвет текста вместо переменных', async () => {
    const html = await highlightCode('const a = 1', 'ts')
    expect(html).not.toMatch(/<pre[^>]*style="[^"]*color:/)
  })
})
