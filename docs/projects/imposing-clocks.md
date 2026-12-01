# Imposing Clocks

- `index.tsx` управляет галереей и глобальными клавишами `M`/`Escape`; тап по левой/правой половине переключает часы.
- Тап-навигация использует общий `attachTapSides` из `shared/lib/host/tap` и висит на корне проекта, а не на `window`: шапка и кнопка темы не листают часы. Пока открыта карта, навигация отключена, поэтому выбор точки в Leaflet не переключает часы.
- `ui/*` — пять SVG-часов; крупные статические SVG обновляют только `transform`/координаты через refs.
- Чистая логика: `lib/time.ts`, `lib/sun.ts`; `lib/leaflet.ts` — ленивый `import('leaflet')`.
- Плавные часы (`Sunrise/Sunset`, `Rotary`, `Retrograde`, `Orbit`) используют `useAnimationFrame`; `Binary` — `useNow`.
- Восход/закат — с `AbortController` и fallback; Leaflet — с cleanup `map.remove()`.
- Часовой пояс и sun times кэшируются в `sessionStorage` по координатам и дате (`lib/sunCache.ts`).
- Leaflet — npm-пакет (`leaflet`, типы `@types/leaflet`); `leaflet/dist/leaflet.css` импортируется в `LocationMap.tsx`, а переопределения в `index.module.css` через `:global` сильнее правил пакета: порядок CSS при сборке не гарантирован.
- Размер всех часов ограничен шириной контейнера `.clock-view` (`width: 100%; max-width: var(--clock-diameter)`), поэтому на узких экранах они не выходят за поля и остаются по центру.
