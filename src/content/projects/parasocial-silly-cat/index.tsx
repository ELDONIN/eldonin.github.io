'use client'

/* eslint-disable @typescript-eslint/no-non-null-assertion -- спрайты и аудио-буферы гарантированно загружены */
/* eslint-disable @typescript-eslint/no-unnecessary-condition -- проверки Web API браузера (AudioContext/ImageBitmap) */
/* eslint-disable @next/next/no-img-element -- спрайты-плейсхолдеры подменяются динамически через JS */

import { useEffect, useId, useRef, useState } from 'react'
import { framesDuration, pickMeowIndex, soundDurationMs, type PetSide } from './lib/pet'
import styles from './index.module.css'

const BASE = '/projects/parasocial-silly-cat'
const MEOWS = [1, 2, 3, 4].map((n) => `${BASE}/meow_${String(n)}.mp3`)
const GANGSTA_SOUND = `${BASE}/gangstas_paradise.mp3`
const CAT_IMG = `${BASE}/silly_cat_meow.webp`
const CAT_FRAMES_IMG = `${BASE}/silly_cat_meow_frames.webp`
const PAT_IMG = `${BASE}/hand_pat.webp`
const EEK_DANCE_2 = `${BASE}/silly_cat_dance_2.webp`
const EEK_DANCE_1 = `${BASE}/silly_cat_dance_1.webp`
const EEK_SOUND = `${BASE}/the_penis_eek.mp3`

const FALLBACK_MS = 1500
const COOLDOWN_MS = 450
const SQUASH = 0.07
const PREP_LEAD_MS = 200
const SLOW_HINT_MS = 1500
const SPAM_CLICKS = 8
const SPAM_WINDOW_MS = 2000
const EEK_LOCK_MS = 300
const EEK_PATS = 2
const EEK_FALLBACK_MS = 3000
const EEK_HOLD_MS = 4000
const EEK_DANCE_2_LOOPS = 2
const SOUND_WAIT_MS = 8000
const END_GUARD_MS = 250
const FETCH_TIMEOUT_MS = 15_000
const PET_PATS = 2
// 1-based: мяуканье проигрывает кадры 1..4 и остаётся на четвёртом.
const CAT_FREEZE_FRAME = 4

interface Asset {
  blob: Blob
  ms: number
  loops: number
  frames: number[]
}

type Mode = 'loading' | 'idle' | 'petting' | 'eek'
type View = 'idle' | 'meow' | 'hold' | 'anim'

export default function Project() {
  const [mode, setMode] = useState<Mode>('loading')
  const [view, setView] = useState<View>('idle')
  const [side, setSide] = useState<PetSide>('top')
  const [ready, setReady] = useState(false)
  const hintId = useId()

  const stageRef = useRef<HTMLDivElement>(null)
  const spriteRef = useRef<HTMLDivElement>(null)
  const idleRef = useRef<HTMLCanvasElement>(null)
  const meowRef = useRef<HTMLCanvasElement>(null)
  const holdRef = useRef<HTMLCanvasElement>(null)
  const patRef = useRef<HTMLDivElement>(null)
  const animRef = useRef<HTMLImageElement>(null)
  const patImgRef = useRef<HTMLImageElement>(null)
  const hintRef = useRef<HTMLParagraphElement>(null)
  const statusRef = useRef<HTMLParagraphElement>(null)
  const topZoneRef = useRef<HTMLButtonElement>(null)
  const bottomZoneRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const stage = stageRef.current!
    const sprite = spriteRef.current!
    const idle = idleRef.current!
    const meow = meowRef.current!
    const hold = holdRef.current!
    const pat = patRef.current!
    const hint = hintRef.current!
    const status = statusRef.current!
    const topZone = topZoneRef.current!
    const bottomZone = bottomZoneRef.current!
    let anim = animRef.current!
    let patImg = patImgRef.current!

    // Состояние (мутабельное для логики; синхронизируется с React для CSS)
    let mode: Mode = 'loading'
    let eekReady = false
    let lastMeow = -1
    let lastClick = 0
    let clicks: number[] = []
    let patLockUntil = 0
    let animEpoch = 0
    let patEpoch = 0
    let petEpoch = 0
    let petStartedAt = 0
    let petEndAt = 0
    let petSource: AudioBufferSourceNode | null = null
    let eekSource: AudioBufferSourceNode | null = null
    let cancelled = false
    let eekRequested = false

    const timers = {
      pet: new Set<ReturnType<typeof setTimeout>>(),
      pat: new Set<ReturnType<typeof setTimeout>>(),
      tail: new Set<ReturnType<typeof setTimeout>>(),
      eek: new Set<ReturnType<typeof setTimeout>>(),
    }
    function later(group: keyof typeof timers, fn: () => unknown, ms: number): void {
      const id = setTimeout(
        () => {
          timers[group].delete(id)
          void fn()
        },
        Math.max(0, ms),
      )
      timers[group].add(id)
    }
    function clearGroup(group: keyof typeof timers): void {
      timers[group].forEach(clearTimeout)
      timers[group].clear()
    }

    function syncMode(next: Mode): void {
      mode = next
      setMode(next)
    }
    function syncView(next: View): void {
      setView(next)
    }
    function announce(text: string): void {
      status.textContent = text
    }

    const assets = new Map<string, Asset>()
    const sounds = new Map<string, AudioBuffer>()
    const soundJobs = new Map<string, Promise<AudioBuffer>>()
    const imgUrls = new WeakMap<HTMLImageElement, string>()
    let catStrip: { src: ImageBitmap | HTMLImageElement; w: number; h: number } | null = null

    // AudioContext создаётся только после жеста: до клика звук всё равно заблокирован.
    let actx: AudioContext | null = null
    function ensureAudio(): AudioContext | null {
      if (!actx) {
        const AC =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        actx = AC ? new AC() : null
      }
      if (actx && actx.state !== 'running') actx.resume().catch(() => {})
      return actx
    }

    function fail(src: string): Error {
      return new Error(`Не удалось загрузить ${src}`)
    }

    function tag(v: DataView, o: number): string {
      return String.fromCharCode(
        v.getUint8(o),
        v.getUint8(o + 1),
        v.getUint8(o + 2),
        v.getUint8(o + 3),
      )
    }

    function webpInfo(buf: ArrayBuffer): { ms: number; loops: number; frames: number[] } {
      const none = { ms: 0, loops: 0, frames: [] as number[] }
      if (buf.byteLength < 12) return none
      const v = new DataView(buf)
      if (tag(v, 0) !== 'RIFF' || tag(v, 8) !== 'WEBP') return none
      let off = 12
      let total = 0
      let loops = 0
      let hasAnim = false
      const frames: number[] = []
      while (off + 8 <= buf.byteLength) {
        const name = tag(v, off)
        const size = v.getUint32(off + 4, true)
        if (name === 'ANIM' && off + 14 <= buf.byteLength) {
          hasAnim = true
          loops = v.getUint16(off + 12, true)
        }
        if (name === 'ANMF' && off + 23 <= buf.byteLength) {
          const d =
            v.getUint8(off + 20) | (v.getUint8(off + 21) << 8) | (v.getUint8(off + 22) << 16)
          const ms = d <= 10 ? 100 : d
          total += ms
          frames.push(ms)
        }
        off += 8 + size + (size & 1)
      }
      return hasAnim ? { ms: total, loops, frames } : none
    }

    async function fetchBuffer(src: string): Promise<ArrayBuffer> {
      try {
        const res = await fetch(src, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
        if (!res.ok) throw new Error('bad status')
        return await res.arrayBuffer()
      } catch {
        throw fail(src)
      }
    }

    async function loadImage(src: string): Promise<void> {
      const buf = await fetchBuffer(src)
      const info = webpInfo(buf)
      assets.set(src, {
        blob: new Blob([buf], { type: 'image/webp' }),
        ms: info.ms,
        loops: info.loops,
        frames: info.frames,
      })
    }

    async function loadSound(src: string): Promise<AudioBuffer> {
      const ctx = actx
      if (!ctx) throw fail(src)
      const buf = await fetchBuffer(src)
      let decoded: AudioBuffer
      try {
        decoded = await ctx.decodeAudioData(buf)
      } catch {
        throw fail(src)
      }
      sounds.set(src, decoded)
      return decoded
    }

    function ensureSound(src: string): Promise<AudioBuffer> {
      const cached = sounds.get(src)
      if (cached) return Promise.resolve(cached)
      const pending = soundJobs.get(src)
      if (pending) return pending
      const job = loadSound(src)
      soundJobs.set(src, job)
      void job.catch(() => {
        soundJobs.delete(src)
      })
      return job
    }

    function loadSounds(): void {
      for (const src of [...MEOWS, GANGSTA_SOUND, EEK_SOUND]) {
        void ensureSound(src).catch(() => {})
      }
    }

    function prepareEek(): void {
      if (eekRequested) return
      eekRequested = true
      const dance1 = loadImage(EEK_DANCE_1).catch(() => {})
      const dance2 = loadImage(EEK_DANCE_2)
        .then(() => frameOf(assets.get(EEK_DANCE_2)!.blob))
        .then((frame) => {
          if (!cancelled) drawTo(hold, frame)
        })
        .catch(() => {})
      void Promise.allSettled([dance1, dance2]).then((results) => {
        if (cancelled) return
        eekReady = results[0]?.status === 'fulfilled' && results[1]?.status === 'fulfilled'
      })
    }

    async function frameOf(
      blob: Blob,
    ): Promise<{ src: ImageBitmap | HTMLImageElement; w: number; h: number }> {
      try {
        const bmp = await createImageBitmap(blob)
        return { src: bmp, w: bmp.width, h: bmp.height }
      } catch {
        /* пробуем через Image */
      }
      const url = URL.createObjectURL(blob)
      try {
        const img = new Image()
        img.src = url
        await img.decode()
        return { src: img, w: img.naturalWidth, h: img.naturalHeight }
      } finally {
        URL.revokeObjectURL(url)
      }
    }

    function drawTo(
      canvas: HTMLCanvasElement,
      frame: { src: ImageBitmap | HTMLImageElement; w: number; h: number },
    ): void {
      canvas.width = frame.w
      canvas.height = frame.h
      canvas.getContext('2d')?.drawImage(frame.src, 0, 0)
    }

    // Мяуканье: кадры из горизонтальной полосы рисуем сами, чтобы остановиться
    // ровно на CAT_FREEZE_FRAME и не запускать бесконечный webp-цикл.
    function drawCatFrame(index: number): void {
      const strip = catStrip
      const count = assets.get(CAT_IMG)?.frames.length ?? 0
      if (!strip || count === 0) return
      const frameW = strip.w / count
      const frameH = strip.h
      meow.width = frameW
      meow.height = frameH
      meow
        .getContext('2d')
        ?.drawImage(strip.src, index * frameW, 0, frameW, frameH, 0, 0, frameW, frameH)
    }

    function playCatMeow(epoch: number): void {
      const frames = assets.get(CAT_IMG)?.frames ?? []
      if (!catStrip || frames.length === 0) return
      drawCatFrame(0)
      syncView('meow')
      const limit = Math.min(CAT_FREEZE_FRAME, frames.length)
      for (let i = 1; i < limit; i += 1) {
        const index = i
        later(
          'pat',
          () => {
            if (epoch === petEpoch && mode === 'petting') drawCatFrame(index)
          },
          framesDuration(frames, i),
        )
      }
    }

    const durationOf = (src: string): number => assets.get(src)?.ms ?? 0
    const needsRestart = (src: string): boolean => {
      const a = assets.get(src)
      return !!a && a.ms > 0 && a.loops !== 0
    }

    function revokeImg(img: HTMLImageElement): void {
      const url = imgUrls.get(img)
      if (!url) return
      URL.revokeObjectURL(url)
      imgUrls.delete(img)
    }

    async function makeImg(src: string, className: string | undefined): Promise<HTMLImageElement> {
      const img = new Image()
      img.className = className ?? ''
      img.alt = ''
      img.draggable = false
      img.decoding = 'async'
      const url = URL.createObjectURL(assets.get(src)!.blob)
      imgUrls.set(img, url)
      img.src = url
      try {
        await img.decode()
      } catch {
        /* покажем как есть */
      }
      return img
    }

    function swapAnim(img: HTMLImageElement): void {
      anim.replaceWith(img)
      revokeImg(anim)
      anim = img
      syncView('anim')
    }

    function swapPat(img: HTMLImageElement): void {
      patImg.replaceWith(img)
      revokeImg(patImg)
      patImg = img
      pat.classList.add(styles.playing!)
    }

    function scheduleAhead(
      group: keyof typeof timers,
      atMs: number,
      lead: number,
      make: () => Promise<HTMLImageElement>,
      apply: (img: HTMLImageElement) => void,
    ): void {
      let pending: Promise<HTMLImageElement> | null = null
      const prepare = () => pending ?? (pending = make())
      later(group, () => prepare(), atMs - lead)
      later(
        group,
        async () => {
          apply(await prepare())
        },
        atMs,
      )
    }

    function playBuffer(buffer: AudioBuffer | undefined): AudioBufferSourceNode | null {
      if (!actx || !buffer) return null
      const source = actx.createBufferSource()
      source.buffer = buffer
      source.connect(actx.destination)
      source.start()
      return source
    }
    function stopSource(source: AudioBufferSourceNode | null): void {
      if (!source) return
      try {
        source.stop()
      } catch {
        /* уже остановлен */
      }
    }

    function pickSound(direction: PetSide): string {
      if (direction === 'bottom') return GANGSTA_SOUND
      const index = pickMeowIndex(MEOWS.length, lastMeow, Math.random)
      if (index < 0) return MEOWS[0]!
      lastMeow = index
      return MEOWS[index]!
    }

    function stopPetSource(): void {
      if (!petSource) return
      petSource.onended = null
      stopSource(petSource)
      petSource = null
    }

    function finishPet(epoch: number): void {
      if (epoch !== petEpoch || mode !== 'petting') return
      petEndAt = 0
      petEpoch += 1
      clearGroup('pet')
      clearGroup('pat')
      clearGroup('tail')
      stopPetSource()
      resetPats()
      syncView('idle')
      syncMode('idle')
    }

    function petMinMs(): number {
      return durationOf(CAT_IMG) || FALLBACK_MS
    }

    // Хвост анимации (кадры 5..N) должен закончиться ровно к концу звука/минимума.
    function scheduleCatTail(epoch: number, endAt: number): void {
      clearGroup('tail')
      const frames = assets.get(CAT_IMG)?.frames ?? []
      if (!catStrip || frames.length <= CAT_FREEZE_FRAME) return
      const tailMs =
        framesDuration(frames, frames.length) - framesDuration(frames, CAT_FREEZE_FRAME)
      if (tailMs <= 0) return
      let at = endAt - tailMs
      for (let index = CAT_FREEZE_FRAME; index < frames.length; index += 1) {
        const frameIndex = index
        later(
          'tail',
          () => {
            if (epoch === petEpoch && mode === 'petting') drawCatFrame(frameIndex)
          },
          at - performance.now(),
        )
        at += frames[index] ?? 0
      }
    }

    // Фиксируем конец поглаживания и расписание хвоста; страховочный таймер закроет режим,
    // даже если onended не придёт.
    function schedulePetEnd(epoch: number, endAt: number): void {
      petEndAt = endAt
      scheduleCatTail(epoch, endAt)
      later(
        'pet',
        () => {
          requestFinishPet(epoch)
        },
        Math.max(0, endAt - performance.now()) + END_GUARD_MS,
      )
    }

    function requestFinishPet(epoch: number): void {
      if (epoch !== petEpoch || mode !== 'petting') return
      const remaining = petEndAt - performance.now()
      if (remaining > 0) {
        later(
          'pet',
          () => {
            finishPet(epoch)
          },
          remaining,
        )
        return
      }
      finishPet(epoch)
    }

    function startPetSound(epoch: number, buffer: AudioBuffer): void {
      stopPetSource()
      const source = playBuffer(buffer)
      if (!source) {
        schedulePetEnd(epoch, Math.max(petStartedAt + petMinMs(), performance.now() + FALLBACK_MS))
        return
      }
      const soundMs = soundDurationMs(buffer.duration, FALLBACK_MS)
      schedulePetEnd(epoch, Math.max(petStartedAt + petMinMs(), performance.now() + soundMs))
      petSource = source
      source.onended = () => {
        if (petSource === source) petSource = null
        requestFinishPet(epoch)
      }
    }

    function playPetSound(epoch: number, src: string): void {
      const cached = sounds.get(src)
      if (cached) {
        startPetSound(epoch, cached)
        return
      }
      schedulePetEnd(epoch, Math.max(petStartedAt + petMinMs(), performance.now() + SOUND_WAIT_MS))
      void ensureSound(src)
        .then((buffer) => {
          if (cancelled || epoch !== petEpoch || mode !== 'petting') return
          clearGroup('pet')
          startPetSound(epoch, buffer)
        })
        .catch(() => {
          if (cancelled || epoch !== petEpoch || mode !== 'petting') return
          clearGroup('pet')
          schedulePetEnd(
            epoch,
            Math.max(petStartedAt + petMinMs(), performance.now() + FALLBACK_MS),
          )
        })
    }

    function prefersReducedMotion(): boolean {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches
    }

    function squashKeyframes(): Keyframe[] {
      return [
        { transform: 'scaleY(1)' },
        { transform: `scaleY(${String(1 - SQUASH)})` },
        { transform: 'scaleY(1)' },
      ]
    }

    function patKeyframes(direction: PetSide): Keyframe[] {
      const drop = stage.offsetHeight * SQUASH * (direction === 'top' ? 1 : -1)
      return [
        { transform: 'translateX(-50%) translateY(0)' },
        { transform: `translateX(-50%) translateY(${String(drop)}px)` },
        { transform: 'translateX(-50%) translateY(0)' },
      ]
    }

    function resetPats(): void {
      clearGroup('pat')
      ;[sprite, pat].forEach((el) => {
        el.getAnimations().forEach((a) => {
          a.cancel()
        })
      })
      pat.classList.remove(styles.playing!)
    }

    function startPat(ms: number, img: HTMLImageElement, direction: PetSide): void {
      swapPat(img)
      const opts: KeyframeAnimationOptions = { duration: ms, easing: 'ease-in-out' }
      sprite.animate(squashKeyframes(), opts)
      pat.animate(patKeyframes(direction), opts)
    }

    function startPetPat(direction: PetSide): void {
      const ms = durationOf(PAT_IMG) || FALLBACK_MS
      const opts: KeyframeAnimationOptions = {
        duration: ms,
        easing: 'ease-in-out',
        iterations: PET_PATS,
      }
      sprite.animate(squashKeyframes(), opts)
      pat.animate(patKeyframes(direction), opts)
      later(
        'pat',
        () => {
          pat.classList.remove(styles.playing!)
        },
        ms * PET_PATS,
      )
    }

    async function showPetVisuals(epoch: number, direction: PetSide): Promise<void> {
      const patNew = await makeImg(PAT_IMG, styles.patImg)
      if (cancelled || epoch !== petEpoch || mode !== 'petting') {
        revokeImg(patNew)
        return
      }
      resetPats()
      swapPat(patNew)
      playCatMeow(epoch)
      startPetPat(direction)
    }

    function startPetting(direction: PetSide): void {
      const epoch = ++petEpoch
      petStartedAt = performance.now()
      petEndAt = 0
      clearGroup('pet')
      clearGroup('pat')
      clearGroup('tail')
      stopPetSource()
      resetPats()
      setSide(direction)
      syncMode('petting')
      playPetSound(epoch, pickSound(direction))
      if (prefersReducedMotion()) syncView('idle')
      else void showPetVisuals(epoch, direction).catch(() => {})
    }

    async function runPatBurst(count: number, direction: PetSide): Promise<void> {
      const pEpoch = ++patEpoch
      const patNew = await makeImg(PAT_IMG, styles.patImg)
      if (cancelled || pEpoch !== patEpoch) {
        revokeImg(patNew)
        return
      }
      resetPats()
      setSide(direction)
      const ms = durationOf(PAT_IMG) || FALLBACK_MS
      startPat(ms, patNew, direction)
      for (let i = 1; i < count; i += 1) {
        scheduleAhead(
          'pat',
          i * ms,
          Math.min(PREP_LEAD_MS, ms / 2),
          () => makeImg(PAT_IMG, styles.patImg),
          (img) => {
            if (pEpoch === patEpoch) startPat(ms, img, direction)
            else revokeImg(img)
          },
        )
      }
      later(
        'pat',
        () => {
          pat.classList.remove(styles.playing!)
        },
        count * ms,
      )
    }

    function startEek(): void {
      syncMode('eek')
      announce('Кот разошёлся и танцует.')
      petEpoch += 1
      petEndAt = 0
      clearGroup('pet')
      clearGroup('tail')
      stopPetSource()
      resetPats()
      clearGroup('eek')
      stopSource(eekSource)
      const epoch = ++animEpoch
      patEpoch += 1
      patLockUntil = performance.now() + EEK_LOCK_MS

      const d2 = durationOf(EEK_DANCE_2) || FALLBACK_MS
      const d1 = durationOf(EEK_DANCE_1) || FALLBACK_MS
      const buffer = sounds.get(EEK_SOUND)
      const audioMs = buffer ? buffer.duration * 1000 : EEK_FALLBACK_MS

      const dance2Total = EEK_HOLD_MS + d2 * EEK_DANCE_2_LOOPS
      const tailMs = Math.max(d1, audioMs - dance2Total)
      const endMs = Math.max(dance2Total + tailMs, audioMs)

      const show = (src: string, atMs: number): void => {
        scheduleAhead(
          'eek',
          atMs,
          PREP_LEAD_MS,
          () => makeImg(src, styles.anim),
          (img) => {
            if (epoch === animEpoch) swapAnim(img)
          },
        )
      }

      syncView('hold')
      eekSource = playBuffer(buffer)

      show(EEK_DANCE_2, EEK_HOLD_MS)
      if (needsRestart(EEK_DANCE_2)) {
        for (let t = EEK_HOLD_MS + d2; t < dance2Total; t += d2) show(EEK_DANCE_2, t)
      }

      show(EEK_DANCE_1, dance2Total)
      if (needsRestart(EEK_DANCE_1)) {
        for (let t = dance2Total + d1; t < endMs; t += d1) show(EEK_DANCE_1, t)
      }

      later('eek', endEek, endMs)
    }

    function endEek(): void {
      if (mode !== 'eek') return
      clearGroup('eek')
      stopSource(eekSource)
      eekSource = null
      animEpoch += 1
      patEpoch += 1
      resetPats()
      syncView('idle')
      syncMode('idle')
      announce('Кот успокоился.')
    }

    function onClick(direction: PetSide): void {
      if (mode === 'loading') return
      ensureAudio()
      loadSounds()
      prepareEek()

      const now = performance.now()
      clicks = clicks.filter((t) => now - t < SPAM_WINDOW_MS)
      clicks.push(now)
      if (mode !== 'eek' && eekReady && clicks.length >= SPAM_CLICKS) {
        clicks = []
        startEek()
      }

      if (now - lastClick < COOLDOWN_MS) return
      lastClick = now

      if (mode === 'eek') {
        if (now < patLockUntil) return
        void runPatBurst(EEK_PATS, direction).catch(() => {})
        return
      }
      startPetting(direction)
    }

    const onTopClick = (): void => {
      onClick('top')
    }
    const onBottomClick = (): void => {
      onClick('bottom')
    }
    function onKeyDown(e: KeyboardEvent): void {
      if (e.repeat) e.preventDefault()
    }

    topZone.addEventListener('keydown', onKeyDown)
    bottomZone.addEventListener('keydown', onKeyDown)
    topZone.addEventListener('click', onTopClick)
    bottomZone.addEventListener('click', onBottomClick)

    async function init(): Promise<void> {
      const slowTimer = setTimeout(() => {
        if (cancelled || mode !== 'loading') return
        hint.textContent = 'Загрузка…'
        hint.hidden = false
      }, SLOW_HINT_MS)

      const catJob = loadImage(CAT_IMG)
      const patJob = loadImage(PAT_IMG)
      const framesJob = loadImage(CAT_FRAMES_IMG)
      try {
        await Promise.all([catJob, patJob, framesJob])
        if (cancelled) return
        const frame = await frameOf(assets.get(CAT_IMG)!.blob)
        const strip = await frameOf(assets.get(CAT_FRAMES_IMG)!.blob)
        if (cancelled) return
        stage.style.aspectRatio = `${String(frame.w)} / ${String(frame.h)}`
        drawTo(idle, frame)
        catStrip = strip
        drawCatFrame(0)
      } catch {
        if (cancelled) return
        clearTimeout(slowTimer)
        hint.textContent =
          'Не удалось подготовить картинку кота. Проверь файлы и запускай через HTTP-сервер.'
        hint.classList.add(styles.hintError!)
        hint.hidden = false
        return
      }

      if (cancelled) return
      clearTimeout(slowTimer)
      hint.hidden = true
      syncView('idle')
      syncMode('idle')
      setReady(true)
    }

    void init()

    return () => {
      cancelled = true
      petEpoch += 1
      petEndAt = 0
      clearGroup('pet')
      clearGroup('pat')
      clearGroup('tail')
      clearGroup('eek')
      stopPetSource()
      stopSource(eekSource)
      if (actx) actx.close().catch(() => {})
      topZone.removeEventListener('keydown', onKeyDown)
      bottomZone.removeEventListener('keydown', onKeyDown)
      topZone.removeEventListener('click', onTopClick)
      bottomZone.removeEventListener('click', onBottomClick)
    }
  }, [])

  return (
    <div className={styles.root} data-mode={mode}>
      <div className={styles.stage} ref={stageRef} data-side={side}>
        <div className={styles.cat} data-view={view}>
          <div className={styles.sprite} ref={spriteRef}>
            <canvas className={styles.idle} ref={idleRef} />
            <canvas className={styles.meow} ref={meowRef} />
            <canvas className={styles.hold} ref={holdRef} />
            <img className={styles.anim} ref={animRef} alt="" draggable={false} />
          </div>
          <button
            className={`${styles.zone!} ${styles.zoneTop!}`}
            ref={topZoneRef}
            type="button"
            aria-label="Погладить кота сверху"
            aria-describedby={hintId}
            disabled={!ready}
          />
          <button
            className={`${styles.zone!} ${styles.zoneBottom!}`}
            ref={bottomZoneRef}
            type="button"
            aria-label="Погладить кота снизу"
            aria-describedby={hintId}
            disabled={!ready}
          />
        </div>
        <div className={styles.pat} ref={patRef}>
          <img className={styles.patImg} ref={patImgRef} alt="" draggable={false} />
        </div>
      </div>
      <p id={hintId} className={styles.srOnly}>
        Сверху кот мяукает, снизу звучит музыка.
      </p>
      <p className={styles.hint} ref={hintRef} hidden />
      <p className={styles.srOnly} ref={statusRef} role="status" aria-live="polite" />
    </div>
  )
}
