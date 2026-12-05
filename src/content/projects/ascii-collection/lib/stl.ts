// Парсер STL для Render3D: binary и ASCII → треугольная сетка с усреднёнными нормалями.
// Чистая логика без DOM: файл читает React-хост, готовую модель принимает движок.

export type StlVec3 = [number, number, number]
export type StlFace = [number, number, number]

export interface StlMesh {
  vertices: StlVec3[]
  /** Нормали вершин, усреднённые по смежным треугольникам: сглаженный свет без швов. */
  normals: StlVec3[]
  faces: StlFace[]
  /** Число невырожденных треугольников после склейки вершин. */
  triangles: number
}

export interface StlLimits {
  maxBytes: number
  maxTriangles: number
}

export const STL_LIMITS: StlLimits = {
  maxBytes: 8 * 1024 * 1024,
  maxTriangles: 50_000,
}

export type StlParseResult = { ok: true; mesh: StlMesh } | { ok: false; error: string }

// Плоский массив 9 чисел на треугольник (три вершины подряд) — общий выход обоих форматов.
type RawTriangles = number[]
// 'too-many' — треугольников больше лимита: дальше читать незачем.
type RawParse = RawTriangles | 'too-many' | null

/** Округление координат при склейке вершин: 4 знака после запятой. */
const KEY_DIGITS = 4

/** Длина файла бинарного STL: 80 байт заголовка + 4 байта счётчика + 50 байт на треугольник. */
const BINARY_HEADER_BYTES = 84
const BINARY_TRIANGLE_BYTES = 50

export function parseStl(buffer: ArrayBuffer, limits: StlLimits = STL_LIMITS): StlParseResult {
  if (buffer.byteLength === 0) {
    return { ok: false, error: 'FILE IS EMPTY' }
  }
  if (buffer.byteLength > limits.maxBytes) {
    return { ok: false, error: tooLargeMessage(limits) }
  }

  // Сначала строгий binary: длина файла должна совпасть с заголовком и счётчиком.
  const exactBinary = readBinaryTriangles(buffer, limits.maxTriangles, true)
  if (exactBinary === 'too-many') {
    return { ok: false, error: tooManyMessage(limits) }
  }
  if (exactBinary) {
    return buildModel(exactBinary, limits)
  }

  const ascii = readAsciiTriangles(buffer, limits.maxTriangles)
  if (ascii === 'too-many') {
    return { ok: false, error: tooManyMessage(limits) }
  }
  if (ascii) {
    return buildModel(ascii, limits)
  }

  // Binary с хвостом после последнего треугольника.
  const looseBinary = readBinaryTriangles(buffer, limits.maxTriangles, false)
  if (looseBinary === 'too-many') {
    return { ok: false, error: tooManyMessage(limits) }
  }
  if (looseBinary) {
    return buildModel(looseBinary, limits)
  }

  return { ok: false, error: 'NOT A VALID STL FILE' }
}

function tooLargeMessage(limits: StlLimits): string {
  const megabytes = Math.floor(limits.maxBytes / (1024 * 1024))
  return `FILE IS TOO LARGE (MAX ${String(megabytes)} MB)`
}

/** Сообщение о превышении размера: нужно хосту, чтобы не читать огромный файл в память. */
export function stlTooLargeMessage(limits: StlLimits = STL_LIMITS): string {
  return tooLargeMessage(limits)
}

function tooManyMessage(limits: StlLimits): string {
  return `TOO MANY TRIANGLES (MAX ${String(limits.maxTriangles)})`
}

function buildModel(triangles: RawTriangles, limits: StlLimits): StlParseResult {
  if (triangles.length < 9 || triangles.length % 9 !== 0) {
    return { ok: false, error: 'STL HAS NO TRIANGLES' }
  }
  if (triangles.length / 9 > limits.maxTriangles) {
    return { ok: false, error: tooManyMessage(limits) }
  }

  const mesh = buildMesh(triangles)
  if (!mesh) {
    return { ok: false, error: 'STL HAS NO TRIANGLES' }
  }
  return { ok: true, mesh }
}

/**
 * Binary STL: 80 байт заголовка, uint32 LE со счётчиком, дальше по 50 байт на грань
 * (нормаль 3×float32, три вершины 3×float32, uint16 атрибут). Нормали пересчитываем сами.
 */
function readBinaryTriangles(
  buffer: ArrayBuffer,
  maxTriangles: number,
  exactLength: boolean,
): RawParse {
  if (buffer.byteLength < BINARY_HEADER_BYTES) return null

  const view = new DataView(buffer)
  const count = view.getUint32(80, true)
  if (count === 0) return null

  const total = BINARY_HEADER_BYTES + count * BINARY_TRIANGLE_BYTES
  if (exactLength ? total !== buffer.byteLength : total > buffer.byteLength) return null
  if (count > maxTriangles) return 'too-many'

  const triangles: number[] = new Array<number>(count * 9)
  let offset = BINARY_HEADER_BYTES
  for (let triangle = 0; triangle < count; triangle += 1) {
    offset += 12
    for (let component = 0; component < 9; component += 1) {
      triangles[triangle * 9 + component] = view.getFloat32(offset, true)
      offset += 4
    }
    offset += 2
  }
  return triangles
}

/** ASCII STL: строки `vertex x y z`, по три вершины на грань. */
function readAsciiTriangles(buffer: ArrayBuffer, maxTriangles: number): RawParse {
  const text = new TextDecoder().decode(buffer)
  if (!/^\s*solid/i.test(text.slice(0, 64))) return null

  const triangles: number[] = []
  const pattern = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/g
  let trianglesRead = 0
  let match: RegExpExecArray | null = pattern.exec(text)
  while (match !== null) {
    const x = Number(match[1])
    const y = Number(match[2])
    const z = Number(match[3])
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
      triangles.push(x, y, z)
      if (triangles.length % 9 === 0) {
        trianglesRead += 1
        if (trianglesRead > maxTriangles) return 'too-many'
      }
    }
    match = pattern.exec(text)
  }

  if (triangles.length === 0 || triangles.length % 9 !== 0) return null
  return triangles
}

/**
 * Склеивает одинаковые вершины, переводит модель в систему камеры (STL z-up → y-up),
 * центрирует в 0 и вписывает в сферу радиуса 1. Масштаб дальше задаёт слайдер размера.
 */
function buildMesh(triangles: RawTriangles): StlMesh | null {
  const points: StlVec3[] = []
  for (let index = 0; index < triangles.length; index += 3) {
    const x = triangles[index]
    const y = triangles[index + 1]
    const z = triangles[index + 2]
    if (x === undefined || y === undefined || z === undefined) return null
    // Битые координаты не роняют рендер: грань с ними ниже просто пропускается.
    const broken = !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)
    points.push(broken ? [Number.NaN, Number.NaN, Number.NaN] : [x, z, -y])
  }

  const bounds = measureBounds(points)
  if (!bounds) return null

  const vertices: StlVec3[] = []
  const normalSums: StlVec3[] = []
  const faces: StlFace[] = []
  const indexByKey = new Map<string, number>()

  const vertexIndex = (point: StlVec3): number => {
    if (!Number.isFinite(point[0]) || !Number.isFinite(point[1]) || !Number.isFinite(point[2])) {
      return -1
    }
    const x = (point[0] - bounds.center[0]) * bounds.scale
    const y = (point[1] - bounds.center[1]) * bounds.scale
    const z = (point[2] - bounds.center[2]) * bounds.scale
    const key = `${x.toFixed(KEY_DIGITS)},${y.toFixed(KEY_DIGITS)},${z.toFixed(KEY_DIGITS)}`
    const existing = indexByKey.get(key)
    if (existing !== undefined) return existing
    const index = vertices.length
    indexByKey.set(key, index)
    vertices.push([x, y, z])
    normalSums.push([0, 0, 0])
    return index
  }

  for (let index = 0; index < points.length; index += 3) {
    const a = points[index]
    const b = points[index + 1]
    const c = points[index + 2]
    if (!a || !b || !c) continue
    const ia = vertexIndex(a)
    const ib = vertexIndex(b)
    const ic = vertexIndex(c)
    if (ia < 0 || ib < 0 || ic < 0) continue

    const va = vertices[ia]
    const vb = vertices[ib]
    const vc = vertices[ic]
    if (!va || !vb || !vc) continue
    // Векторное произведение = удвоенная площадь, поэтому сумма нормалей взвешена по площади.
    const normal = cross(va, vb, vc)
    if (Math.hypot(normal[0], normal[1], normal[2]) < 1e-12) continue

    faces.push([ia, ib, ic])
    const na = normalSums[ia]
    const nb = normalSums[ib]
    const nc = normalSums[ic]
    if (!na || !nb || !nc) continue
    na[0] += normal[0]
    na[1] += normal[1]
    na[2] += normal[2]
    nb[0] += normal[0]
    nb[1] += normal[1]
    nb[2] += normal[2]
    nc[0] += normal[0]
    nc[1] += normal[1]
    nc[2] += normal[2]
  }

  if (faces.length === 0 || vertices.length === 0) return null

  const normals: StlVec3[] = normalSums.map((sum) => {
    const length = Math.hypot(sum[0], sum[1], sum[2])
    return length < 1e-9 ? [0, 1, 0] : [sum[0] / length, sum[1] / length, sum[2] / length]
  })

  return { vertices, normals, faces, triangles: faces.length }
}

function measureBounds(points: StlVec3[]): { center: StlVec3; scale: number } | null {
  let minX = Infinity
  let minY = Infinity
  let minZ = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  let maxZ = -Infinity

  points.forEach((point) => {
    if (!Number.isFinite(point[0]) || !Number.isFinite(point[1]) || !Number.isFinite(point[2])) {
      return
    }
    minX = Math.min(minX, point[0])
    minY = Math.min(minY, point[1])
    minZ = Math.min(minZ, point[2])
    maxX = Math.max(maxX, point[0])
    maxY = Math.max(maxY, point[1])
    maxZ = Math.max(maxZ, point[2])
  })

  if (!Number.isFinite(minX) || !Number.isFinite(maxX)) return null

  const center: StlVec3 = [(minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2]
  const radius = Math.hypot((maxX - minX) / 2, (maxY - minY) / 2, (maxZ - minZ) / 2)
  if (radius < 1e-9) return null

  return { center, scale: 1 / radius }
}

function cross(a: StlVec3, b: StlVec3, c: StlVec3): StlVec3 {
  const abx = b[0] - a[0]
  const aby = b[1] - a[1]
  const abz = b[2] - a[2]
  const acx = c[0] - a[0]
  const acy = c[1] - a[1]
  const acz = c[2] - a[2]
  return [aby * acz - abz * acy, abz * acx - abx * acz, abx * acy - aby * acx]
}
