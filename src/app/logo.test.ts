import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { LOGO_PATH, LOGO_RADIUS, LOGO_TRANSFORM, LOGO_VIEW_BOX } from '@/shared/config/logo'

const ROOT = process.cwd()

/** Геометрия из favicon.svg: шапка обязана рисовать ту же звезду. */
function faviconGeometry(): { viewBox: string; transform: string; radius: string; path: string } {
  const source = readFileSync(path.join(ROOT, 'public/favicon.svg'), 'utf8')
  const viewBox = /<svg[^>]*\sviewBox="([^"]+)"/.exec(source)?.[1]
  const transform = /<g[^>]*\stransform="([^"]+)"/.exec(source)?.[1]
  const radius = /<circle[^>]*\sr="([^"]+)"/.exec(source)?.[1]
  const logoPath = /<path[^>]*\sd="([^"]+)"/.exec(source)?.[1]
  if (!viewBox || !transform || !radius || !logoPath) {
    throw new Error('favicon.svg: не найдены svg/g/circle/path')
  }
  return { viewBox, transform, radius, path: logoPath }
}

describe('логотип', () => {
  it('совпадает по геометрии с public/favicon.svg', () => {
    expect({
      viewBox: LOGO_VIEW_BOX,
      transform: LOGO_TRANSFORM,
      radius: LOGO_RADIUS,
      path: LOGO_PATH,
    }).toEqual(faviconGeometry())
  })
})
