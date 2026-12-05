'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { DragEvent } from 'react'
import { cx } from '@/shared/lib/cx'
import { VisuallyHidden } from '@/shared/ui/VisuallyHidden/VisuallyHidden'
import { ASCII_RAMP, asciiCellSpec, asciiText, buildAsciiGrid } from './lib/ascii'
import { measureAsciiGlyph } from './lib/asciiRender'
import { encodeWebpBlob } from './lib/exportImage'
import { fitSize } from './lib/fit'
import { loadImageFile } from './lib/image'
import { renderMode } from './lib/renderMode'
import { resizeRgba } from './lib/resize'
import { sampleImage, type SampleId } from './lib/samples'
import { beginSave } from './lib/save'
import { loadSettings, saveSettings } from './lib/settings'
import type {
  AsciiParams,
  DitherParams,
  HalftoneParams,
  Mode,
  RgbaImage,
  Settings,
} from './lib/types'
import { AsciiControls } from './ui/AsciiControls'
import { DitherControls } from './ui/DitherControls'
import { ExportBar } from './ui/ExportBar'
import { HalftoneControls } from './ui/HalftoneControls'
import { ModeTabs } from './ui/ModeTabs'
import { Preview } from './ui/Preview'
import { SourceBar } from './ui/SourceBar'
import styles from './index.module.css'

const PREVIEW_MAX = 1280
const EXPORT_MAX = 2560
const DEBOUNCE_MS = 80

const INSTRUCTIONS: Record<Mode, string> = {
  dither:
    'Processed image preview. Choose a dithering algorithm, the number of colors from the image and tone controls. The black and white checkbox turns the palette into gray levels.',
  halftone:
    'Halftone preview. Change the cell size, screen angle, dot shape and tone. The result is a black and white dot screen.',
  ascii:
    'ASCII preview. Change the character cell size and glyph direction. Horizontal keeps the image in place, makes wide cells and turns the glyphs 90 degrees. Download the WebP image or the plain text.',
}

const VIEW_HINT = 'Zoom with the mouse wheel or the zoom buttons, drag to pan. Fit resets the view.'

const TITLES: Record<Mode, string> = {
  dither: 'Dither preview',
  halftone: 'Halftone preview',
  ascii: 'ASCII preview',
}

export default function Project() {
  const [settings, setSettings] = useState<Settings>(() => loadSettings())
  const [source, setSource] = useState<RgbaImage>(() => sampleImage('gradient'))
  const [sample, setSample] = useState<SampleId | 'file'>('gradient')
  const [sourceName, setSourceName] = useState<string | null>(null)
  const [preview, setPreview] = useState<RgbaImage | null>(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [sourceVersion, setSourceVersion] = useState(0)

  const work = useMemo(() => {
    const size = fitSize(source.width, source.height, PREVIEW_MAX)
    return resizeRgba(source, size.width, size.height)
  }, [source])

  useEffect(() => {
    let cancelled = false
    const handle = window.setTimeout(() => {
      try {
        const next = renderMode(work, settings)
        if (!cancelled) setPreview(next)
      } catch {
        if (!cancelled) setError('Could not apply this effect.')
      }
    }, DEBOUNCE_MS)

    return () => {
      cancelled = true
      window.clearTimeout(handle)
    }
  }, [work, settings])

  useEffect(() => {
    saveSettings(settings)
  }, [settings])

  const changeMode = useCallback((mode: Mode) => {
    setSettings((previous) => ({ ...previous, mode }))
  }, [])

  const changeDither = useCallback((patch: Partial<DitherParams>) => {
    setSettings((previous) => ({ ...previous, dither: { ...previous.dither, ...patch } }))
  }, [])

  const changeHalftone = useCallback((patch: Partial<HalftoneParams>) => {
    setSettings((previous) => ({ ...previous, halftone: { ...previous.halftone, ...patch } }))
  }, [])

  const changeAscii = useCallback((patch: Partial<AsciiParams>) => {
    setSettings((previous) => ({ ...previous, ascii: { ...previous.ascii, ...patch } }))
  }, [])

  const chooseSample = useCallback((id: SampleId) => {
    setSource(sampleImage(id))
    setSample(id)
    setSourceName(null)
    setSourceVersion((version) => version + 1)
    setError(null)
  }, [])

  const openFile = useCallback((file: File) => {
    setLoading(true)
    setError(null)
    void (async () => {
      try {
        const image = await loadImageFile(file)
        setSource(image)
        setSample('file')
        setSourceName(file.name)
        setSourceVersion((version) => version + 1)
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Could not read this image.')
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  const handleDragOver = (event: DragEvent<HTMLDivElement>): void => {
    if (!event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    setDragOver(true)
  }

  const handleDragLeave = (event: DragEvent<HTMLDivElement>): void => {
    const related = event.relatedTarget
    if (related instanceof Node && event.currentTarget.contains(related)) return
    setDragOver(false)
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>): void => {
    event.preventDefault()
    setDragOver(false)
    const file = event.dataTransfer.files.item(0)
    if (file) openFile(file)
  }

  const handleExport = useCallback(() => {
    setError(null)
    void (async () => {
      const target = await beginSave('image-processor.webp', 'WebP image', 'image/webp', 'webp')
      if (target === 'cancelled') return

      setBusy(true)
      try {
        const size = fitSize(source.width, source.height, EXPORT_MAX)
        const exportSource = resizeRgba(source, size.width, size.height)
        const blob = await encodeWebpBlob(renderMode(exportSource, settings))
        await target.write(blob)
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Export failed.')
      } finally {
        setBusy(false)
      }
    })()
  }, [settings, source])

  const handleText = useCallback(() => {
    setError(null)
    void (async () => {
      const target = await beginSave('image-processor.txt', 'Text file', 'text/plain', 'txt')
      if (target === 'cancelled') return

      try {
        const size = fitSize(source.width, source.height, EXPORT_MAX)
        const exportSource = resizeRgba(source, size.width, size.height)
        const glyph = measureAsciiGlyph(settings.ascii.cell)
        const spec = asciiCellSpec(settings.ascii.cell, glyph.advance, settings.ascii.orientation)
        const grid = buildAsciiGrid(exportSource, spec.width, spec.height, ASCII_RAMP)
        const blob = new Blob([asciiText(grid)], { type: 'text/plain;charset=utf-8' })
        await target.write(blob)
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Could not build the text file.')
      }
    })()
  }, [settings, source])

  return (
    <div
      className={cx(styles.root, dragOver && styles.rootDrag)}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <VisuallyHidden as="h2">Image Processor</VisuallyHidden>

      <div className={styles.stage}>
        <Preview
          image={preview}
          label={TITLES[settings.mode]}
          instructions={`${INSTRUCTIONS[settings.mode]} ${VIEW_HINT}`}
          resetToken={sourceVersion}
        />
        {dragOver ? (
          <p className={styles.dropHint} lang="en">
            Drop an image to open it.
          </p>
        ) : null}
      </div>

      <aside className={styles.panel} lang="en">
        <ModeTabs mode={settings.mode} onChange={changeMode} />

        <SourceBar
          sample={sample}
          sourceName={sourceName}
          dimensions={`${String(source.width)} × ${String(source.height)}`}
          loading={loading}
          onSample={chooseSample}
          onFile={openFile}
        />

        {settings.mode === 'dither' ? (
          <DitherControls params={settings.dither} onChange={changeDither} />
        ) : settings.mode === 'halftone' ? (
          <HalftoneControls params={settings.halftone} onChange={changeHalftone} />
        ) : (
          <AsciiControls params={settings.ascii} onChange={changeAscii} />
        )}

        <ExportBar
          mode={settings.mode}
          busy={busy}
          disabled={preview === null || loading}
          onExport={handleExport}
          onText={handleText}
        />

        <p className={styles.status} aria-live="polite">
          {busy ? 'Encoding lossless WebP…' : ''}
        </p>

        {error !== null ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
      </aside>
    </div>
  )
}
