'use client'

import type { Map as LeafletMap } from 'leaflet'
import { useEffect, useRef, useState } from 'react'
import { formatCoordinate } from '../lib/time'
import { loadLeaflet } from '../lib/leaflet'
import type { Coordinates } from '../lib/sun'
import { s } from './classes'
import 'leaflet/dist/leaflet.css'

interface LocationMapProps {
  open: boolean
  location: Coordinates
  onPick: (lat: number, lon: number) => void
  onClose: () => void
}

export function LocationMap({ open, location, onPick, onClose }: LocationMapProps) {
  const surfaceRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const pickRef = useRef(onPick)
  pickRef.current = onPick
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!open) return
    closeRef.current?.focus()
  }, [open])

  useEffect(() => {
    if (!open) return
    const surface = surfaceRef.current
    if (!surface) return

    let cancelled = false
    let map: LeafletMap | null = null
    let timer = 0

    void loadLeaflet().then((leaflet) => {
      if (cancelled) return
      if (!leaflet) {
        setFailed(true)
        return
      }

      setFailed(false)
      map = leaflet.map(surface, {
        center: [location.lat, location.lon],
        zoom: 2,
        minZoom: 2,
        maxZoom: 8,
        worldCopyJump: true,
        zoomControl: true,
        attributionControl: true,
      })

      leaflet
        .tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        })
        .addTo(map)

      const icon = leaflet.divIcon({
        className: '',
        html: `<div class="${s('map-marker')}"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      })
      leaflet.marker([location.lat, location.lon], { icon }).addTo(map)
      map.on('click', (event) => {
        pickRef.current(event.latlng.lat, event.latlng.lng)
      })

      timer = window.setTimeout(() => {
        if (!map) return
        map.invalidateSize()
        map.setView([location.lat, location.lon], map.getZoom(), { animate: false })
      }, 0)
    })

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      map?.remove()
      map = null
    }
  }, [open, location.lat, location.lon])

  if (!open) return null

  return (
    <div
      className={s('map-overlay')}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className={s('map-panel')}
        role="dialog"
        aria-modal="true"
        aria-labelledby="map-panel-title"
      >
        <div className={s('map-panel-header')}>
          <div>
            <h3 className={s('map-panel-title')} id="map-panel-title">
              Sunrise and sunset point
            </h3>
            <p className={s('map-panel-copy')}>
              Click the map to choose a place. The clock will recalculate sunrise and sunset for
              this point. Press Esc to close.
            </p>
          </div>
          <button className={s('map-close-button')} type="button" onClick={onClose} ref={closeRef}>
            Close
          </button>
        </div>
        {failed ? (
          <div className={s('map-surface') + ' ' + s('map-surface--fallback')}>
            The map library could not be loaded. Check your connection and reload the page.
          </div>
        ) : (
          <div
            className={s('map-surface')}
            ref={surfaceRef}
            aria-label="World map for choosing a point"
          />
        )}
        <p className={s('map-coordinates')}>
          {formatCoordinate(location.lat, 'N', 'S')}, {formatCoordinate(location.lon, 'E', 'W')}
        </p>
      </div>
    </div>
  )
}
