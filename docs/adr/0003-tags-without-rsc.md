# 0003. Фильтры по тегам без RSC-навигации

- **Дата:** 2026-11-30
- **Статус:** accepted

## Контекст

`router.replace` в App Router — soft navigation: на каждый клик по тегу Next запрашивал RSC-payload для нового URL, поэтому фильтрация зависела от сети.

## Решение

Выбор тегов хранится в общем store (`features/collection/lib/tagsStore.ts`), адрес меняется через `history.replaceState`. `useSearchParams` остаётся входом для навигации Next и back/forward; `BackLink` читает тот же store.

## Последствия

- Фильтрация мгновенная, запросов на клик нет, работает офлайн.
- `?tags=` по-прежнему шарится; канонический URL не меняется.
- URL-функции покрыты юнит-тестами; `tagsStore` (`getTagsKey`, `setTags`, `syncTagsFromUrl`) — в `tagsStore.test.ts` с подменой `window` и `history`.

## Альтернативы

- Оставить `router.replace` — проще, но сетевой round-trip на каждый клик.
- `useOptimistic` — убирает задержку UI, но запрос остаётся.

## Когда пересмотреть

- Появится серверная фильтрация или поиск, где URL обязан обновлять серверное состояние.
