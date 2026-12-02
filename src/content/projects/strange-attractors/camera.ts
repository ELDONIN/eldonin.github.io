/* eslint-disable @typescript-eslint/no-non-null-assertion -- матрицы гарантированно 3×3 */
import { pinchDistance, pinchMidpoint, pinchZoom } from '@/shared/lib/host/pinch'
import type { Attractor } from './definitions'

type Matrix3 = number[][]

interface CameraState {
  matrixOverride: Matrix3 | null
  pointerId: number | null
  dragMode: 'rotate' | 'pan' | null
  dragging: boolean
  startVector: { x: number; y: number; z: number } | null
  startMatrix: Matrix3 | null
  startClientX: number
  startClientY: number
  offsetX: number
  offsetY: number
  startOffsetX: number
  startOffsetY: number
  viewScale: number
}

interface PinchState {
  distance: number
  zoom: number
  offsetX: number
  offsetY: number
  midX: number
  midY: number
}

const MIN_ZOOM = 0.35
const MAX_ZOOM = 10
const ZOOM_SENSITIVITY = 0.0012
const PAN_SENSITIVITY = 1
const ROTATE_SENSITIVITY = 2

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function normalizeVector3(vector: { x: number; y: number; z: number }) {
  const length = Math.hypot(vector.x, vector.y, vector.z) || 1
  return { x: vector.x / length, y: vector.y / length, z: vector.z / length }
}

function crossVector3(
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number },
) {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }
}

function dotVector3(
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number },
) {
  return a.x * b.x + a.y * b.y + a.z * b.z
}

function multiplyMatrix3(a: Matrix3, b: Matrix3): Matrix3 {
  return [
    [
      a[0]![0]! * b[0]![0]! + a[0]![1]! * b[1]![0]! + a[0]![2]! * b[2]![0]!,
      a[0]![0]! * b[0]![1]! + a[0]![1]! * b[1]![1]! + a[0]![2]! * b[2]![1]!,
      a[0]![0]! * b[0]![2]! + a[0]![1]! * b[1]![2]! + a[0]![2]! * b[2]![2]!,
    ],
    [
      a[1]![0]! * b[0]![0]! + a[1]![1]! * b[1]![0]! + a[1]![2]! * b[2]![0]!,
      a[1]![0]! * b[0]![1]! + a[1]![1]! * b[1]![1]! + a[1]![2]! * b[2]![1]!,
      a[1]![0]! * b[0]![2]! + a[1]![1]! * b[1]![2]! + a[1]![2]! * b[2]![2]!,
    ],
    [
      a[2]![0]! * b[0]![0]! + a[2]![1]! * b[1]![0]! + a[2]![2]! * b[2]![0]!,
      a[2]![0]! * b[0]![1]! + a[2]![1]! * b[1]![1]! + a[2]![2]! * b[2]![1]!,
      a[2]![0]! * b[0]![2]! + a[2]![1]! * b[1]![2]! + a[2]![2]! * b[2]![2]!,
    ],
  ]
}

function orthonormalizeMatrix3(matrix: Matrix3): Matrix3 {
  const xAxis = normalizeVector3({ x: matrix[0]![0]!, y: matrix[0]![1]!, z: matrix[0]![2]! })
  const ySeed = { x: matrix[1]![0]!, y: matrix[1]![1]!, z: matrix[1]![2]! }
  const zAxis = normalizeVector3(crossVector3(xAxis, ySeed))
  const yAxis = normalizeVector3(crossVector3(zAxis, xAxis))
  return [
    [xAxis.x, xAxis.y, xAxis.z],
    [yAxis.x, yAxis.y, yAxis.z],
    [zAxis.x, zAxis.y, zAxis.z],
  ]
}

function buildAxisAngleMatrix(axis: { x: number; y: number; z: number }, angle: number): Matrix3 {
  const normalizedAxis = normalizeVector3(axis)
  const { x, y, z } = normalizedAxis
  const cosAngle = Math.cos(angle)
  const sinAngle = Math.sin(angle)
  const t = 1 - cosAngle

  return [
    [t * x * x + cosAngle, t * x * y - sinAngle * z, t * x * z + sinAngle * y],
    [t * x * y + sinAngle * z, t * y * y + cosAngle, t * y * z - sinAngle * x],
    [t * x * z - sinAngle * y, t * y * z + sinAngle * x, t * z * z + cosAngle],
  ]
}

function buildArcballRotation(
  fromVector: { x: number; y: number; z: number },
  toVector: { x: number; y: number; z: number },
): Matrix3 {
  const dot = clamp(dotVector3(fromVector, toVector), -1, 1)
  const axis = crossVector3(fromVector, toVector)
  const axisLength = Math.hypot(axis.x, axis.y, axis.z)

  if (axisLength < 1e-6) {
    if (dot > 0.9999) return buildAxisAngleMatrix({ x: 0, y: 1, z: 0 }, 0)
    const fallbackAxis =
      Math.abs(fromVector.x) < 0.9
        ? crossVector3(fromVector, { x: 1, y: 0, z: 0 })
        : crossVector3(fromVector, { x: 0, y: 1, z: 0 })
    return buildAxisAngleMatrix(fallbackAxis, Math.PI)
  }

  return buildAxisAngleMatrix(axis, Math.acos(dot) * ROTATE_SENSITIVITY)
}

function projectPointerToArcball(
  rect: DOMRect,
  clientX: number,
  clientY: number,
  origin: { x: number; y: number },
  panX: number,
  panY: number,
): { x: number; y: number; z: number } {
  const radius = Math.max(1, Math.min(rect.width, rect.height) * 0.5)
  const localX = (clientX - rect.left - (origin.x + panX)) / radius
  const localY = (origin.y + panY - (clientY - rect.top)) / radius
  const lengthSquared = localX * localX + localY * localY

  if (lengthSquared <= 1) {
    return { x: localX, y: localY, z: Math.sqrt(1 - lengthSquared) }
  }

  const normalizedXY = normalizeVector3({ x: localX, y: localY, z: 0 })
  return { x: normalizedXY.x, y: normalizedXY.y, z: 0 }
}

function getCameraMatrix(camera: Attractor['camera']): Matrix3 {
  return camera.matrix.map((row) => row.slice())
}

export interface CameraController {
  state: CameraState
  getActiveCamera(): { matrix: Matrix3 }
  getActiveView(): { offsetX: number; offsetY: number; scale: number }
  resetView(): void
  startCameraDrag(event: PointerEvent): void
  updateCameraDrag(event: PointerEvent): void
  stopCameraDrag(event?: PointerEvent): void
  handleCameraWheel(event: WheelEvent): void
  handleCameraDoubleClick(event: MouseEvent): void
  handleCanvasContextMenu(event: Event): void
  handlePointerLeave(event: PointerEvent): void
  isRotationDragActive(): boolean
}

export function createCameraController(
  canvas: HTMLCanvasElement,
  getCurrentAttractor: () => Attractor,
  getViewOrigin: () => { x: number; y: number },
): CameraController {
  const state: CameraState = {
    matrixOverride: null,
    pointerId: null,
    dragMode: null,
    dragging: false,
    startVector: null,
    startMatrix: null,
    startClientX: 0,
    startClientY: 0,
    offsetX: 0,
    offsetY: 0,
    startOffsetX: 0,
    startOffsetY: 0,
    viewScale: 1,
  }
  const pointers = new Map<number, { x: number; y: number }>()
  let pinch: PinchState | null = null

  function syncCursor(): void {
    canvas.style.cursor = state.dragging ? 'grabbing' : 'grab'
  }

  function getActiveCamera(): { matrix: Matrix3 } {
    const { camera } = getCurrentAttractor()
    const matrix = state.matrixOverride ?? getCameraMatrix(camera)
    return { matrix }
  }

  function getActiveView(): { offsetX: number; offsetY: number; scale: number } {
    return { offsetX: state.offsetX, offsetY: state.offsetY, scale: state.viewScale }
  }

  function releaseCapture(pointerId: number): void {
    try {
      canvas.releasePointerCapture(pointerId)
    } catch {
      // Захват уже снят — игнорируем.
    }
  }

  function clearDragState(): void {
    state.pointerId = null
    state.dragMode = null
    state.dragging = false
    state.startVector = null
    state.startMatrix = null
    state.startClientX = 0
    state.startClientY = 0
    syncCursor()
  }

  function endDrag(): void {
    if (state.pointerId !== null) releaseCapture(state.pointerId)
    clearDragState()
  }

  function resetView(): void {
    const { camera, view } = getCurrentAttractor()
    state.matrixOverride = getCameraMatrix(camera)
    state.offsetX = 0
    state.offsetY = 0
    state.viewScale = clamp(view.scale, MIN_ZOOM, MAX_ZOOM)
    syncCursor()
  }

  function beginRotation(event: PointerEvent): void {
    state.pointerId = event.pointerId
    state.dragMode = 'rotate'
    state.dragging = true
    state.startClientX = event.clientX
    state.startClientY = event.clientY
    state.startOffsetX = state.offsetX
    state.startOffsetY = state.offsetY
    state.startVector = projectPointerToArcball(
      canvas.getBoundingClientRect(),
      event.clientX,
      event.clientY,
      getViewOrigin(),
      state.offsetX,
      state.offsetY,
    )
    state.startMatrix = getActiveCamera().matrix.map((row) => row.slice())
    canvas.setPointerCapture(event.pointerId)
    syncCursor()
  }

  function beginPan(event: PointerEvent): void {
    state.pointerId = event.pointerId
    state.dragMode = 'pan'
    state.dragging = true
    state.startClientX = event.clientX
    state.startClientY = event.clientY
    state.startOffsetX = state.offsetX
    state.startOffsetY = state.offsetY
    state.startVector = null
    state.startMatrix = null
    canvas.setPointerCapture(event.pointerId)
    syncCursor()
  }

  function beginPinch(): void {
    pinch = null
    if (pointers.size !== 2) return
    const [a, b] = [...pointers.values()]
    if (!a || !b) return
    const mid = pinchMidpoint(a, b)
    pinch = {
      distance: pinchDistance(a, b),
      zoom: state.viewScale,
      offsetX: state.offsetX,
      offsetY: state.offsetY,
      midX: mid.x,
      midY: mid.y,
    }
  }

  function startCameraDrag(event: PointerEvent): void {
    event.preventDefault()

    if (event.pointerType === 'touch') {
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      canvas.setPointerCapture(event.pointerId)
      if (pointers.size === 1) {
        beginRotation(event)
      } else if (pointers.size === 2) {
        // Второй палец отменяет вращение и включает pinch; захваты не снимаем.
        clearDragState()
        beginPinch()
      }
      syncCursor()
      return
    }

    if (state.dragging) return
    const isPanDrag = event.button === 1 || event.button === 2
    if (isPanDrag) beginPan(event)
    else beginRotation(event)
  }

  function updateCameraDrag(event: PointerEvent): void {
    if (pointers.has(event.pointerId)) {
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })

      if (pinch) {
        if (pointers.size < 2) {
          pinch = null
        } else {
          const [a, b] = [...pointers.values()]
          if (a && b) {
            state.viewScale = pinchZoom(
              pinch.zoom,
              pinch.distance,
              pinchDistance(a, b),
              MIN_ZOOM,
              MAX_ZOOM,
            )
            const mid = pinchMidpoint(a, b)
            state.offsetX = pinch.offsetX + (mid.x - pinch.midX)
            state.offsetY = pinch.offsetY + (mid.y - pinch.midY)
          }
          syncCursor()
          return
        }
      }

      if (!state.dragging || event.pointerId !== state.pointerId) return
    } else if (!state.dragging || event.pointerId !== state.pointerId) {
      return
    }

    if (state.dragMode === 'pan') {
      state.offsetX = state.startOffsetX + (event.clientX - state.startClientX) * PAN_SENSITIVITY
      state.offsetY = state.startOffsetY + (event.clientY - state.startClientY) * PAN_SENSITIVITY
    } else if (state.startVector && state.startMatrix) {
      const currentVector = projectPointerToArcball(
        canvas.getBoundingClientRect(),
        event.clientX,
        event.clientY,
        getViewOrigin(),
        state.startOffsetX,
        state.startOffsetY,
      )
      const deltaRotation = buildArcballRotation(state.startVector, currentVector)
      state.matrixOverride = orthonormalizeMatrix3(
        multiplyMatrix3(deltaRotation, state.startMatrix),
      )
    }

    syncCursor()
  }

  function stopCameraDrag(event?: PointerEvent): void {
    if (event && pointers.has(event.pointerId)) {
      pointers.delete(event.pointerId)
      releaseCapture(event.pointerId)
      if (pointers.size < 2) pinch = null
      else if (pinch) beginPinch()
      if (state.pointerId === event.pointerId) clearDragState()
      syncCursor()
      return
    }
    endDrag()
  }

  function handleCameraWheel(event: WheelEvent): void {
    event.preventDefault()
    const zoomFactor = Math.exp(-event.deltaY * ZOOM_SENSITIVITY)
    state.viewScale = clamp(state.viewScale * zoomFactor, MIN_ZOOM, MAX_ZOOM)
    syncCursor()
  }

  function handleCameraDoubleClick(event: MouseEvent): void {
    if (event.button !== 0) return
    event.preventDefault()
    stopCameraDrag()
    resetView()
  }

  function handleCanvasContextMenu(event: Event): void {
    event.preventDefault()
  }

  function handlePointerLeave(event: PointerEvent): void {
    // Захваченный палец продолжает жест даже за пределами canvas.
    if (pointers.has(event.pointerId)) return
    if (!state.dragging || event.pointerId !== state.pointerId) return
    stopCameraDrag(event)
  }

  function isRotationDragActive(): boolean {
    return state.dragging && state.dragMode === 'rotate'
  }

  return {
    state,
    getActiveCamera,
    getActiveView,
    resetView,
    startCameraDrag,
    updateCameraDrag,
    stopCameraDrag,
    handleCameraWheel,
    handleCameraDoubleClick,
    handleCanvasContextMenu,
    handlePointerLeave,
    isRotationDragActive,
  }
}
