export type MediaKind = 'image' | 'video' | 'audio' | 'document'

const VIDEO = new Set(['mp4', 'webm'])
const AUDIO = new Set(['mp3', 'ogg', 'wav', 'm4a'])
const IMAGE = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'svg'])
const DOCUMENT = new Set(['pdf'])

/** Полный список поддерживаемых расширений (docs/AUTHORING.md). */
export const SUPPORTED_MEDIA_EXTENSIONS = [...IMAGE, ...VIDEO, ...AUDIO, ...DOCUMENT].sort()

/** Расширение файла без точки и без query/fragment, в нижнем регистре. */
export function mediaExtension(url: string): string {
  const clean = url.split(/[?#]/)[0] ?? ''
  const name = clean.split('/').pop() ?? ''
  const dot = name.lastIndexOf('.')
  return dot < 0 ? '' : name.slice(dot + 1).toLowerCase()
}

/** Определяет вид медиа по расширению файла (docs/IMPLEMENTATION.md). */
export function mediaKind(url: string): MediaKind {
  const ext = mediaExtension(url)
  if (VIDEO.has(ext)) return 'video'
  if (AUDIO.has(ext)) return 'audio'
  if (DOCUMENT.has(ext)) return 'document'
  return 'image'
}

/** Расширение входит в список поддерживаемых (проверка в remarkArticleRules). */
export function isSupportedMedia(url: string): boolean {
  const ext = mediaExtension(url)
  return VIDEO.has(ext) || AUDIO.has(ext) || IMAGE.has(ext) || DOCUMENT.has(ext)
}
