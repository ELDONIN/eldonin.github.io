export interface Vec3 {
  x: number
  y: number
  z: number
}

export interface Derivative {
  dx: number
  dy: number
  dz: number
}

export interface Particle extends Vec3 {
  alpha: number
  size: number
  delayedZ?: number
  zHistory?: number[]
  zHistoryIndex?: number
}

export interface Attractor {
  name: string
  dt: number
  escapeRadius: number
  camera: { matrix: number[][] }
  /**
   * Визуальный центр: середина 0,5–99,5% габаритов осевшего облака (редкие
   * выбросы не перекашивают кадр), поправленная так, чтобы середина проекции
   * этих габаритов попадала в центр холста для камеры по умолчанию.
   * Статический, чтобы камера не дрожала при запуске.
   */
  center: Vec3
  /** Безразмерный зум. */
  view: { scale: number }
  createParticle(): Particle
  derivative(x: number, y: number, z: number, point?: Particle): Derivative
  beforeStep?(point: Particle): void
  afterStep?(point: Particle): void
}

function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

function createDelayBuffer(length: number, value: number): number[] {
  return Array.from({ length }, () => value)
}

function createParticleVisuals(): { alpha: number; size: number } {
  return { alpha: randomRange(0.18, 0.95), size: randomRange(0.7, 2.2) }
}

function createSphericalParticle(options: {
  minRadius: number
  radiusRange: number
  radiusBiasPower: number
  zJitter: number
}): Particle {
  const distanceBias = Math.random() ** options.radiusBiasPower
  const radius = options.minRadius + distanceBias * options.radiusRange
  const theta = randomRange(0, Math.PI * 2)
  const phi = Math.acos(randomRange(-1, 1))

  return {
    x: radius * Math.sin(phi) * Math.cos(theta),
    y: radius * Math.sin(phi) * Math.sin(theta),
    z: radius * Math.cos(phi) + randomRange(-options.zJitter, options.zJitter),
    ...createParticleVisuals(),
  }
}

export const attractors: Attractor[] = [
  {
    name: 'Lorenz Attractor',
    dt: 0.0025,
    escapeRadius: 180,
    camera: {
      matrix: [
        [0.991035, 0, 0.133599],
        [-0.039098, 0.956219, 0.290029],
        [-0.12775, -0.292653, 0.947647],
      ],
    },
    center: { x: 2.269, y: 0.884, z: 24.861 },
    view: { scale: 0.854 },
    createParticle() {
      return createSphericalParticle({
        minRadius: 24,
        radiusRange: 66,
        radiusBiasPower: 0.55,
        zJitter: 18,
      })
    },
    derivative(x, y, z) {
      const sigma = 10
      const rho = 28
      const beta = 8 / 3
      return { dx: sigma * (y - x), dy: x * (rho - z) - y, dz: x * y - beta * z }
    },
  },
  {
    name: 'Rossler Attractor',
    dt: 0.01,
    escapeRadius: 120,
    camera: {
      matrix: [
        [0.210527, -0.976222, 0.051656],
        [-0.40336, -0.134876, -0.905046],
        [0.890494, 0.169701, -0.422164],
      ],
    },
    center: { x: 0.442, y: -0.831, z: 8.465 },
    view: { scale: 1.172 },
    createParticle() {
      const angle = randomRange(0, Math.PI * 2)
      const radius = randomRange(2, 18)
      return {
        x: Math.cos(angle) * radius + randomRange(-3, 3),
        y: Math.sin(angle) * radius + randomRange(-3, 3),
        z: randomRange(0, 24),
        ...createParticleVisuals(),
      }
    },
    derivative(x, y, z) {
      const a = 0.2
      const b = 0.2
      const c = 5.7
      return { dx: -y - z, dy: x + a * y, dz: b + z * (x - c) }
    },
  },
  {
    name: 'Modified Lu-Chen attractor',
    dt: 0.002,
    escapeRadius: 220,
    camera: {
      matrix: [
        [-0.643825, -0.765091, 0.011151],
        [0.114938, -0.111108, -0.987139],
        [0.756491, -0.634264, 0.159473],
      ],
    },
    center: { x: -0.121, y: -0.197, z: 20.106 },
    view: { scale: 0.656 },
    createParticle() {
      const particle = createSphericalParticle({
        minRadius: 18,
        radiusRange: 54,
        radiusBiasPower: 0.6,
        zJitter: 12,
      })
      const delayLength = 100
      return {
        ...particle,
        delayedZ: particle.z,
        zHistory: createDelayBuffer(delayLength, particle.z),
        zHistoryIndex: 0,
      }
    },
    derivative(x, y, z, point) {
      const a = 35
      const b = 3
      const c = 28
      const d0 = 1
      const d1 = 1
      const d2 = 0
      const delayedZ = point?.delayedZ ?? z
      const f = d0 * z + d1 * delayedZ - d2 * Math.sin(delayedZ)
      return { dx: a * (y - x), dy: (c - a) * x - x * f + c * y, dz: x * y - b * z }
    },
    beforeStep(point) {
      point.delayedZ = point.zHistory?.[point.zHistoryIndex ?? 0]
    },
    afterStep(point) {
      if (!point.zHistory) return
      point.zHistory[point.zHistoryIndex ?? 0] = point.z
      point.zHistoryIndex = ((point.zHistoryIndex ?? 0) + 1) % point.zHistory.length
      point.delayedZ = point.zHistory[point.zHistoryIndex ?? 0]
    },
  },
  {
    name: "Thomas' Cyclically Symmetric Attractor",
    dt: 0.02,
    escapeRadius: 24,
    camera: {
      matrix: [
        [-0.257482, 0.691585, 0.674843],
        [0.833224, 0.512574, -0.207379],
        [-0.489327, 0.508899, -0.708224],
      ],
    },
    center: { x: 0.001, y: 0.016, z: -0.019 },
    view: { scale: 3.749 },
    createParticle() {
      return createSphericalParticle({
        minRadius: 0.12,
        radiusRange: 2.6,
        radiusBiasPower: 0.9,
        zJitter: 0.4,
      })
    },
    derivative(x, y, z) {
      const b = 0.208186
      return { dx: Math.sin(y) - b * x, dy: Math.sin(z) - b * y, dz: Math.sin(x) - b * z }
    },
  },
  {
    name: 'Aizawa Attractor',
    dt: 0.005,
    escapeRadius: 24,
    camera: {
      matrix: [
        [0.906308, -0.422618, 0],
        [0.231681, 0.496732, -0.836462],
        [0.353553, 0.758062, 0.547998],
      ],
    },
    center: { x: 0.028, y: -0.003, z: 0.753 },
    view: { scale: 10 },
    createParticle() {
      const angle = randomRange(0, Math.PI * 2)
      const radius = randomRange(0.35, 1.25)
      return {
        x: Math.cos(angle) * radius + randomRange(-0.08, 0.08),
        y: Math.sin(angle) * radius + randomRange(-0.08, 0.08),
        z: randomRange(-0.2, 1.4),
        ...createParticleVisuals(),
      }
    },
    derivative(x, y, z) {
      const a = 0.95
      const b = 0.7
      const c = 0.6
      const d = 3.5
      const e = 0.25
      const f = 0.1
      return {
        dx: (z - b) * x - d * y,
        dy: d * x + (z - b) * y,
        dz: c + a * z - z ** 3 / 3 - (x * x + y * y) * (1 + e * z) + f * z * x ** 3,
      }
    },
    beforeStep(point) {
      const axisDistance = Math.hypot(point.x, point.y)
      if (axisDistance < 0.08) {
        const kickAngle = randomRange(0, Math.PI * 2)
        const kickStrength = randomRange(0.03, 0.08)
        point.x += Math.cos(kickAngle) * kickStrength
        point.y += Math.sin(kickAngle) * kickStrength
      }
    },
  },
]
