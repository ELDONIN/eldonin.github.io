# Imposing Clocks

- `index.tsx` управляет галереей и глобальными клавишами `M`/`Escape`.
- `ui/*` — пять SVG-часов; крупные статические SVG обновляют только `transform`/координаты через refs.
- Чистая логика: `lib/time.ts`, `lib/sun.ts`, `lib/leaflet.ts`.
- Плавные часы (`Sunrise/Sunset`, `Rotary`, `Retrograde`, `Orbit`) используют `useAnimationFrame`; `Binary` — `useNow`.
- Восход/закат — с `AbortController` и fallback; Leaflet — с cleanup `map.remove()`.
- Часовой пояс и sun times кэшируются в `sessionStorage` по координатам и дате (`lib/sunCache.ts`).
- Стили — `index.module.css`; Leaflet-селекторы через `:global`.
