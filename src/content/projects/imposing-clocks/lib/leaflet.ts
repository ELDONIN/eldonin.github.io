/** Минимальная обёртка над Leaflet, который лежит в public/projects/imposing-clocks. */

export interface LatLng {
  lat: number
  lng: number
}

export interface LeafletMouseEvent {
  latlng: LatLng
}

export interface LeafletMap {
  remove(): void
  invalidateSize(): void
  setView(center: [number, number], zoom: number, options?: { animate?: boolean }): void
  getZoom(): number
  on(event: 'click', handler: (event: LeafletMouseEvent) => void): void
}

export interface LeafletMarker {
  addTo(map: LeafletMap): LeafletMarker
  setLatLng(latlng: [number, number]): void
}

export interface LeafletLayer {
  addTo(map: LeafletMap): LeafletLayer
}

export interface LeafletNamespace {
  map(element: HTMLElement, options: Record<string, unknown>): LeafletMap
  tileLayer(url: string, options: Record<string, unknown>): LeafletLayer
  marker(latlng: [number, number], options: Record<string, unknown>): LeafletMarker
  divIcon(options: Record<string, unknown>): unknown
}

declare global {
  interface Window {
    L?: LeafletNamespace
  }
}

const BASE = '/projects/imposing-clocks'
let loader: Promise<LeafletNamespace | null> | null = null

function loadStylesheet(href: string): void {
  if (document.querySelector(`link[rel="stylesheet"][href="${href}"]`)) return
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = href
  document.head.append(link)
}

function loadScript(href: string): Promise<LeafletNamespace | null> {
  return new Promise((resolve) => {
    const script = document.createElement('script')
    script.src = href
    script.onload = () => {
      resolve(window.L ?? null)
    }
    script.onerror = () => {
      console.error(`Не удалось загрузить Leaflet: ${script.src}`)
      resolve(null)
    }
    document.head.append(script)
  })
}

export function loadLeaflet(): Promise<LeafletNamespace | null> {
  if (typeof window === 'undefined') return Promise.resolve(null)
  if (window.L) return Promise.resolve(window.L)
  if (loader) return loader

  loadStylesheet(`${BASE}/leaflet/leaflet.css`)
  loader = loadScript(`${BASE}/leaflet/leaflet.js`)
  return loader
}
