/**
 * Leaflet из npm-пакета: библиотеке нужен `window`, поэтому её грузим лениво
 * и только в браузере (docs/PROJECTS.md, docs/projects/imposing-clocks.md).
 */

export type LeafletApi = typeof import('leaflet')

type LeafletModule = LeafletApi & { default?: LeafletApi }

let loader: Promise<LeafletApi | null> | null = null

export function loadLeaflet(): Promise<LeafletApi | null> {
  if (typeof window === 'undefined') return Promise.resolve(null)
  loader ??= import('leaflet')
    .then((module: LeafletModule) => module.default ?? module)
    .catch((error: unknown) => {
      console.error('Не удалось загрузить Leaflet', error)
      return null
    })
  return loader
}
