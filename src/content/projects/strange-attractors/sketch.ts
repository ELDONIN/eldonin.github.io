/* eslint-disable @typescript-eslint/no-non-null-assertion -- матрицы гарантированно 3×3 */
import type { HostControls, HostSize, Sketch } from '@/shared/ui/CanvasHost/CanvasHost'
import { claimGlobalKeys } from '@/shared/lib/host/keys'
import { isNextNavigationKey, isPrevNavigationKey, wrapIndex } from '@/shared/lib/host/navigation'
import { attachTapSides } from '@/shared/lib/host/tap'
import { onThemeChange, readHostTokens } from '@/shared/lib/host/palette'
import { createCameraController } from './camera'
import { attractors, type Attractor, type Particle } from './definitions'
import { translateParticle } from './lib/particles'

const PARTICLE_COUNT = 1400
const SUBSTEPS = 4
const BASE_SCALE = 15.5
const TRAIL_FADE = 0.4
const FRAME_TIME_MS = 1000 / 60
const MAX_FRAME_DELTA_MS = 100
const MAX_SIMULATION_STEPS_PER_FRAME = 12

interface Vec3 {
  x: number
  y: number
  z: number
}

export function createSketch(
  canvas: HTMLCanvasElement,
  host: HostControls,
  onNameChange: (name: string) => void,
): Sketch {
  const context = canvas.getContext('2d')
  if (context === null) throw new Error('2d context unavailable')
  const ctx = context

  const initialTokens = readHostTokens()
  let backgroundColor = initialTokens.scene
  let particleColor = initialTokens.foreground

  let width = 0
  let height = 0
  let centerX = 0
  let centerY = 0
  let scale = 0
  let currentAttractorIndex = 0
  let simulationAccumulatorMs = 0

  const particles: Particle[] = []
  const camera = createCameraController(
    canvas,
    () => getCurrentAttractor(),
    () => ({ x: centerX, y: centerY }),
  )

  function getCurrentAttractor(): Attractor {
    return attractors[currentAttractorIndex]!
  }

  function seedParticles(): void {
    const attractor = getCurrentAttractor()
    particles.length = 0
    for (let i = 0; i < PARTICLE_COUNT; i += 1) {
      const particle = attractor.createParticle()
      translateParticle(particle, attractor.center)
      particles.push(particle)
    }
  }

  function stepAttractor(point: Particle): void {
    const attractor = getCurrentAttractor()
    const dt = attractor.dt
    attractor.beforeStep?.(point)
    const k1 = attractor.derivative(point.x, point.y, point.z, point)
    const k2 = attractor.derivative(
      point.x + (k1.dx * dt) / 2,
      point.y + (k1.dy * dt) / 2,
      point.z + (k1.dz * dt) / 2,
      point,
    )
    const k3 = attractor.derivative(
      point.x + (k2.dx * dt) / 2,
      point.y + (k2.dy * dt) / 2,
      point.z + (k2.dz * dt) / 2,
      point,
    )
    const k4 = attractor.derivative(
      point.x + k3.dx * dt,
      point.y + k3.dy * dt,
      point.z + k3.dz * dt,
      point,
    )
    point.x += (dt * (k1.dx + 2 * k2.dx + 2 * k3.dx + k4.dx)) / 6
    point.y += (dt * (k1.dy + 2 * k2.dy + 2 * k3.dy + k4.dy)) / 6
    point.z += (dt * (k1.dz + 2 * k2.dz + 2 * k3.dz + k4.dz)) / 6
    attractor.afterStep?.(point)
  }

  function isParticleValid(point: Particle): boolean {
    const { escapeRadius } = getCurrentAttractor()
    return (
      Number.isFinite(point.x) &&
      Number.isFinite(point.y) &&
      Number.isFinite(point.z) &&
      Math.abs(point.x) < escapeRadius &&
      Math.abs(point.y) < escapeRadius &&
      Math.abs(point.z) < escapeRadius
    )
  }

  function resetParticle(particle: Particle): void {
    const attractor = getCurrentAttractor()
    const fresh = attractor.createParticle()
    particle.x = fresh.x
    particle.y = fresh.y
    particle.z = fresh.z
    particle.alpha = fresh.alpha
    particle.size = fresh.size
    particle.delayedZ = fresh.delayedZ
    particle.zHistory = fresh.zHistory ? fresh.zHistory.slice() : undefined
    particle.zHistoryIndex = fresh.zHistoryIndex ?? 0
    translateParticle(particle, attractor.center)
  }

  function updateSimulation(): void {
    for (const particle of particles) {
      for (let step = 0; step < SUBSTEPS; step += 1) stepAttractor(particle)
      if (!isParticleValid(particle)) resetParticle(particle)
    }
  }

  function project(point: Vec3, cameraMatrix: number[][], center: Vec3) {
    const px = point.x - center.x
    const py = point.y - center.y
    const pz = point.z - center.z
    const x1 = px * cameraMatrix[0]![0]! + py * cameraMatrix[0]![1]! + pz * cameraMatrix[0]![2]!
    const y1 = px * cameraMatrix[1]![0]! + py * cameraMatrix[1]![1]! + pz * cameraMatrix[1]![2]!
    const z2 = px * cameraMatrix[2]![0]! + py * cameraMatrix[2]![1]! + pz * cameraMatrix[2]![2]!
    const depth = Math.max(0.18, 210 / (210 + z2 * 2.2))
    return {
      x: centerX + x1 * scale * depth * 0.4,
      y: centerY + y1 * scale * depth * 0.4,
      depth,
    }
  }

  function clearCanvas(): void {
    ctx.globalAlpha = 1
    if (backgroundColor) ctx.fillStyle = backgroundColor
    ctx.fillRect(0, 0, width, height)
  }

  function renderFrame(
    cameraMatrix: number[][],
    viewScale: number,
    offsetX: number,
    offsetY: number,
  ): void {
    ctx.globalAlpha = TRAIL_FADE
    if (backgroundColor) ctx.fillStyle = backgroundColor
    ctx.fillRect(0, 0, width, height)
    ctx.globalAlpha = 1

    const projected: { x: number; y: number; depth: number; alpha: number; size: number }[] = []
    const center = getCurrentAttractor().center
    for (const particle of particles) {
      const point = project(particle, cameraMatrix, center)
      projected.push({
        x: centerX + (point.x - centerX) * viewScale,
        y: centerY + (point.y - centerY) * viewScale,
        depth: point.depth,
        alpha: particle.alpha,
        size: particle.size,
      })
    }
    projected.sort((a, b) => a.depth - b.depth)

    if (particleColor) ctx.fillStyle = particleColor
    for (const point of projected) {
      const radius = point.size * point.depth
      const x = point.x + offsetX
      const y = point.y + offsetY

      ctx.globalAlpha = 0.05 * point.alpha * point.depth
      ctx.beginPath()
      ctx.arc(x, y, radius * 2.5, 0, Math.PI * 2)
      ctx.fill()

      ctx.globalAlpha = 0.9 * point.alpha
      ctx.beginPath()
      ctx.arc(x, y, Math.max(0.45, radius), 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  function switchAttractor(direction: number): void {
    currentAttractorIndex = wrapIndex(currentAttractorIndex, direction, attractors.length)
    simulationAccumulatorMs = 0
    camera.resetView()
    seedParticles()
    onNameChange(getCurrentAttractor().name)
    clearCanvas()
    host.requestFrame()
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (isPrevNavigationKey(event.key)) {
      switchAttractor(-1)
    } else if (isNextNavigationKey(event.key)) {
      switchAttractor(1)
    }
  }

  const onContextMenu = (event: Event): void => {
    camera.handleCanvasContextMenu(event)
  }
  const onPointerDown = (event: PointerEvent): void => {
    camera.startCameraDrag(event)
    host.requestFrame()
  }
  const onPointerMove = (event: PointerEvent): void => {
    camera.updateCameraDrag(event)
    host.requestFrame()
  }
  const onPointerUp = (event: PointerEvent): void => {
    camera.stopCameraDrag(event)
    host.requestFrame()
  }
  const onPointerCancel = (event: PointerEvent): void => {
    camera.stopCameraDrag(event)
    host.requestFrame()
  }
  const onWheel = (event: WheelEvent): void => {
    camera.handleCameraWheel(event)
    host.requestFrame()
  }
  const onDoubleClick = (event: MouseEvent): void => {
    camera.handleCameraDoubleClick(event)
    host.requestFrame()
  }
  const onPointerLeave = (event: PointerEvent): void => {
    camera.handlePointerLeave(event)
    host.requestFrame()
  }

  canvas.addEventListener('contextmenu', onContextMenu)
  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('pointercancel', onPointerCancel)
  canvas.addEventListener('wheel', onWheel, { passive: false })
  canvas.addEventListener('dblclick', onDoubleClick)
  canvas.addEventListener('pointerleave', onPointerLeave)
  const releaseTapSides = attachTapSides(canvas, {
    onPrev: () => {
      switchAttractor(-1)
    },
    onNext: () => {
      switchAttractor(1)
    },
  })
  const releaseKeys = claimGlobalKeys(canvas, handleKeydown)

  seedParticles()
  camera.resetView()
  onNameChange(getCurrentAttractor().name)

  const stopThemeObserver = onThemeChange(() => {
    const tokens = readHostTokens()
    if (tokens.scene) backgroundColor = tokens.scene
    if (tokens.foreground) particleColor = tokens.foreground
    if (width === 0 || height === 0) return

    // Шлейфы были в цвете прежней темы — начинаем с чистого холста.
    clearCanvas()
    const activeCamera = camera.getActiveCamera()
    const activeView = camera.getActiveView()
    renderFrame(activeCamera.matrix, activeView.scale, activeView.offsetX, activeView.offsetY)
  })

  return {
    resize(size: HostSize) {
      width = size.width
      height = size.height
      centerX = width / 2
      centerY = height / 2
      scale = Math.min(width, height) / BASE_SCALE
      ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0)
      clearCanvas()
    },
    frame(_time: number, delta: number) {
      const frameDeltaMs = Math.min(delta, MAX_FRAME_DELTA_MS)

      if (!camera.isRotationDragActive()) {
        simulationAccumulatorMs += frameDeltaMs
        let simulationSteps = 0
        while (
          simulationAccumulatorMs >= FRAME_TIME_MS &&
          simulationSteps < MAX_SIMULATION_STEPS_PER_FRAME
        ) {
          updateSimulation()
          simulationAccumulatorMs -= FRAME_TIME_MS
          simulationSteps += 1
        }
        if (simulationSteps === MAX_SIMULATION_STEPS_PER_FRAME) simulationAccumulatorMs = 0
      }

      const activeCamera = camera.getActiveCamera()
      const activeView = camera.getActiveView()
      renderFrame(activeCamera.matrix, activeView.scale, activeView.offsetX, activeView.offsetY)
    },
    dispose() {
      canvas.removeEventListener('contextmenu', onContextMenu)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerCancel)
      canvas.removeEventListener('wheel', onWheel)
      canvas.removeEventListener('dblclick', onDoubleClick)
      canvas.removeEventListener('pointerleave', onPointerLeave)
      releaseTapSides()
      releaseKeys()
      stopThemeObserver()
    },
  }
}
