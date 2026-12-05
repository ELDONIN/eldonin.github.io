import type { Size } from './types'

export interface ViewState {
  readonly zoom: number
  readonly panX: number
  readonly panY: number
}

export const MIN_ZOOM = 1
export const MAX_ZOOM = 8
export const INITIAL_VIEW: ViewState = { zoom: 1, panX: 0, panY: 0 }

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function fitScale(
  stageWidth: number,
  stageHeight: number,
  imageWidth: number,
  imageHeight: number,
): number {
  if (stageWidth <= 0 || stageHeight <= 0 || imageWidth <= 0 || imageHeight <= 0) return 1
  return Math.min(stageWidth / imageWidth, stageHeight / imageHeight)
}

export function clampView(view: ViewState, stage: Size, image: Size): ViewState {
  const zoom = clamp(view.zoom, MIN_ZOOM, MAX_ZOOM)
  const scale = fitScale(stage.width, stage.height, image.width, image.height) * zoom
  const limitX = Math.max(0, (image.width * scale - stage.width) / 2)
  const limitY = Math.max(0, (image.height * scale - stage.height) / 2)
  return {
    zoom,
    panX: limitX === 0 ? 0 : clamp(view.panX, -limitX, limitX),
    panY: limitY === 0 ? 0 : clamp(view.panY, -limitY, limitY),
  }
}

export function panBy(
  view: ViewState,
  dx: number,
  dy: number,
  stage: Size,
  image: Size,
): ViewState {
  return clampView({ zoom: view.zoom, panX: view.panX + dx, panY: view.panY + dy }, stage, image)
}

/** Зум вокруг точки сцены: изображение под курсором остаётся на месте. */
export function zoomAtPoint(
  view: ViewState,
  factor: number,
  point: { readonly x: number; readonly y: number },
  stage: Size,
  image: Size,
): ViewState {
  const zoom = clamp(view.zoom * factor, MIN_ZOOM, MAX_ZOOM)
  if (zoom === view.zoom) return clampView(view, stage, image)

  const baseScale = fitScale(stage.width, stage.height, image.width, image.height)
  const oldScale = baseScale * view.zoom
  const oldLeft = (stage.width - image.width * oldScale) / 2 + view.panX
  const oldTop = (stage.height - image.height * oldScale) / 2 + view.panY
  const imageX = oldScale > 0 ? (point.x - oldLeft) / oldScale : 0
  const imageY = oldScale > 0 ? (point.y - oldTop) / oldScale : 0

  const newScale = baseScale * zoom
  const newLeft = point.x - imageX * newScale
  const newTop = point.y - imageY * newScale
  return clampView(
    {
      zoom,
      panX: newLeft - (stage.width - image.width * newScale) / 2,
      panY: newTop - (stage.height - image.height * newScale) / 2,
    },
    stage,
    image,
  )
}
