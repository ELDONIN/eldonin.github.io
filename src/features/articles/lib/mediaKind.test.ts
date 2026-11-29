import { describe, expect, it } from 'vitest'
import { isSupportedMedia, mediaExtension, mediaKind } from './mediaKind'

describe('mediaKind', () => {
  it('mp4/webm → video', () => {
    expect(mediaKind('/media_articles/a.mp4')).toBe('video')
    expect(mediaKind('/media_articles/a.webm')).toBe('video')
  })

  it('mp3 → audio', () => {
    expect(mediaKind('/media_articles/a.mp3')).toBe('audio')
  })

  it('png → image', () => {
    expect(mediaKind('/media_articles/a.png')).toBe('image')
  })

  it('pdf → document', () => {
    expect(mediaKind('/media_articles/a.pdf')).toBe('document')
  })

  it('без расширения → image', () => {
    expect(mediaKind('/media_articles/a')).toBe('image')
  })

  it('расширение не зависит от регистра и query', () => {
    expect(mediaKind('/media_articles/a.MP4?x=1')).toBe('video')
    expect(mediaExtension('/media_articles/a.JPG#top')).toBe('jpg')
  })
})

describe('isSupportedMedia', () => {
  it('поддерживает изображения, видео, аудио и pdf', () => {
    expect(isSupportedMedia('/media_articles/a.webp')).toBe(true)
    expect(isSupportedMedia('/media_articles/a.m4a')).toBe(true)
    expect(isSupportedMedia('/media_articles/a.pdf')).toBe(true)
  })

  it('отклоняет неизвестные и пустые расширения', () => {
    expect(isSupportedMedia('/media_articles/a.exe')).toBe(false)
    expect(isSupportedMedia('/media_articles/a')).toBe(false)
  })
})
