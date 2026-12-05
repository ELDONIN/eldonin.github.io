import { describe, expect, it } from 'vitest'
import { STL_LIMITS, parseStl, type StlMesh } from './stl'

function asciiStl(vertices: readonly (readonly number[])[]): ArrayBuffer {
  const facets: string[] = []
  for (let index = 0; index < vertices.length; index += 3) {
    const triangle = vertices.slice(index, index + 3)
    facets.push(
      [
        '  facet normal 0 0 0',
        '    outer loop',
        ...triangle.map((vertex) => `      vertex ${vertex.join(' ')}`),
        '    endloop',
        '  endfacet',
      ].join('\n'),
    )
  }
  const text = `solid test\n${facets.join('\n')}\nendsolid test\n`
  return new TextEncoder().encode(text).buffer
}

function binaryStl(triangles: readonly (readonly number[])[]): ArrayBuffer {
  const buffer = new ArrayBuffer(84 + triangles.length * 50)
  const view = new DataView(buffer)
  view.setUint32(80, triangles.length, true)
  let offset = 84
  triangles.forEach((triangle) => {
    offset += 12 // нормаль грани: парсер её пересчитывает и не читает
    triangle.forEach((value) => {
      view.setFloat32(offset, value, true)
      offset += 4
    })
    offset += 2
  })
  return buffer
}

function meshOf(result: ReturnType<typeof parseStl>): StlMesh {
  if (!result.ok) throw new Error(result.error)
  return result.mesh
}

function expectNormalized(mesh: StlMesh): void {
  let maxRadius = 0
  mesh.vertices.forEach((vertex) => {
    maxRadius = Math.max(maxRadius, Math.hypot(vertex[0], vertex[1], vertex[2]))
  })
  expect(maxRadius).toBeCloseTo(1, 5)
  mesh.normals.forEach((normal) => {
    expect(Math.hypot(normal[0], normal[1], normal[2])).toBeCloseTo(1, 5)
  })
}

describe('stl: парсер', () => {
  it('читает ASCII STL и переводит z-up в y-up', () => {
    const mesh = meshOf(
      parseStl(
        asciiStl([
          [1, 0, 0],
          [0, 1, 0],
          [0, 0, 1],
        ]),
      ),
    )
    expect(mesh.triangles).toBe(1)
    expect(mesh.faces).toHaveLength(1)
    expect(mesh.vertices).toHaveLength(3)
    // (1,0,0) → (1,0,0); (0,1,0) → (0,0,-1); (0,0,1) → (0,1,0) до центрирования.
    expectNormalized(mesh)
    const ys = mesh.vertices.map((vertex) => vertex[1]).sort((a, b) => a - b)
    expect(ys.at(-1) ?? 0).toBeGreaterThan(0)
  })

  it('читает binary STL и склеивает общие вершины', () => {
    const buffer = binaryStl([
      [0, 0, 0, 1, 0, 0, 0, 1, 0],
      [1, 0, 0, 1, 1, 0, 0, 1, 0],
    ])
    const mesh = meshOf(parseStl(buffer))
    expect(mesh.triangles).toBe(2)
    expect(mesh.vertices).toHaveLength(4)
    expectNormalized(mesh)
  })

  it('возвращает понятные ошибки вместо падения', () => {
    expect(parseStl(new ArrayBuffer(0))).toEqual({ ok: false, error: 'FILE IS EMPTY' })
    expect(parseStl(new TextEncoder().encode('hello').buffer)).toEqual({
      ok: false,
      error: 'NOT A VALID STL FILE',
    })
    const truncated = binaryStl([[0, 0, 0, 1, 0, 0, 0, 1, 0]])
    expect(parseStl(truncated.slice(0, 90))).toEqual({
      ok: false,
      error: 'NOT A VALID STL FILE',
    })
  })

  it('уважает лимиты файла и числа треугольников', () => {
    const buffer = binaryStl([
      [0, 0, 0, 1, 0, 0, 0, 1, 0],
      [1, 0, 0, 1, 1, 0, 0, 1, 0],
    ])
    expect(parseStl(buffer, { maxBytes: 10, maxTriangles: 10 })).toEqual({
      ok: false,
      error: 'FILE IS TOO LARGE (MAX 0 MB)',
    })
    expect(parseStl(buffer, { maxBytes: STL_LIMITS.maxBytes, maxTriangles: 1 })).toEqual({
      ok: false,
      error: 'TOO MANY TRIANGLES (MAX 1)',
    })
  })

  it('игнорирует вырожденные грани с нулевой площадью', () => {
    const mesh = meshOf(
      parseStl(
        asciiStl([
          [0, 0, 0],
          [0, 0, 0],
          [0, 0, 0],
          [1, 0, 0],
          [0, 1, 0],
          [0, 0, 1],
        ]),
      ),
    )
    expect(mesh.triangles).toBe(1)
    expect(mesh.faces).toHaveLength(1)
    expectNormalized(mesh)
  })
})
