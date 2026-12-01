import { afterEach, describe, expect, it, vi } from 'vitest'

interface FakeLocation {
  pathname: string
  search: string
  hash: string
}

/** Подменяет window: location и history.replaceState ведут себя как в браузере. */
function fakeWindow(initial: Partial<FakeLocation>): {
  location: FakeLocation
  history: { replaceState: ReturnType<typeof vi.fn> }
} {
  const location: FakeLocation = {
    pathname: initial.pathname ?? '/playground/',
    search: initial.search ?? '',
    hash: initial.hash ?? '',
  }
  const replaceState = vi.fn((_state: unknown, _title: string, url: string): void => {
    const [withoutHash = '', rawHash] = url.split('#')
    const [pathname = '/', rawQuery] = withoutHash.split('?')
    location.pathname = pathname
    location.search = rawQuery === undefined ? '' : `?${rawQuery}`
    location.hash = rawHash === undefined ? '' : `#${rawHash}`
  })
  return { location, history: { replaceState } }
}

async function loadStore(): Promise<typeof import('./tagsStore')> {
  vi.resetModules()
  return import('./tagsStore')
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('tagsStore', () => {
  it('читает выбранные теги из ?tags= при первом запросе', async () => {
    vi.stubGlobal('window', fakeWindow({ search: '?tags=a,b' }))
    const store = await loadStore()
    expect(store.getTagsKey()).toBe('a,b')
  })

  it('setTags пишет адрес через replaceState и уведомляет подписчиков', async () => {
    const win = fakeWindow({ search: '' })
    vi.stubGlobal('window', win)
    const store = await loadStore()
    const listener = vi.fn()
    store.subscribeTags(listener)

    store.setTags(['x', 'y'])

    expect(win.history.replaceState).toHaveBeenCalledWith(null, '', '/playground/?tags=x,y')
    expect(store.getTagsKey()).toBe('x,y')
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('setTags сохраняет hash и убирает query при пустом выборе', async () => {
    const win = fakeWindow({ search: '?tags=x', hash: '#top' })
    vi.stubGlobal('window', win)
    const store = await loadStore()
    expect(store.getTagsKey()).toBe('x')

    store.setTags([])

    expect(win.history.replaceState).toHaveBeenCalledWith(null, '', '/playground/#top')
    expect(store.getTagsKey()).toBe('')
  })

  it('setTags с тем же выбором не трогает history и не уведомляет', async () => {
    const win = fakeWindow({ search: '?tags=x' })
    vi.stubGlobal('window', win)
    const store = await loadStore()
    const listener = vi.fn()
    store.subscribeTags(listener)
    expect(store.getTagsKey()).toBe('x')

    store.setTags(['x'])

    expect(win.history.replaceState).not.toHaveBeenCalled()
    expect(listener).not.toHaveBeenCalled()
  })

  it('syncTagsFromUrl подхватывает навигацию назад/вперёд', async () => {
    const win = fakeWindow({ search: '?tags=x' })
    vi.stubGlobal('window', win)
    const store = await loadStore()
    const listener = vi.fn()
    store.subscribeTags(listener)
    expect(store.getTagsKey()).toBe('x')

    win.location.search = '?tags=y'
    store.syncTagsFromUrl()

    expect(store.getTagsKey()).toBe('y')
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('syncTagsFromUrl без изменений в адресе молчит', async () => {
    const win = fakeWindow({ search: '?tags=x' })
    vi.stubGlobal('window', win)
    const store = await loadStore()
    const listener = vi.fn()
    store.subscribeTags(listener)

    store.syncTagsFromUrl()

    expect(listener).not.toHaveBeenCalled()
  })

  it('отписанный слушатель больше не получает уведомлений', async () => {
    const win = fakeWindow({ search: '' })
    vi.stubGlobal('window', win)
    const store = await loadStore()
    const listener = vi.fn()
    const unsubscribe = store.subscribeTags(listener)

    unsubscribe()
    store.setTags(['x'])

    expect(listener).not.toHaveBeenCalled()
  })
})
