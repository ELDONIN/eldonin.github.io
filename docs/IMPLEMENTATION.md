# Реализация

Как сайт устроен технически (стек, архитектура, код, тесты, деплой). Требования — в [`REQUIREMENTS.md`](REQUIREMENTS.md). Код ниже — опорные схемы; актуальный код живёт в репозитории.

## 1. Технологический стек

| Область           | Решение                                                                                                                      |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Фреймворк         | Next.js (App Router, 15+), статический экспорт (`output: 'export'`)                                                          |
| Хостинг           | GitHub Pages (деплой через GitHub Actions)                                                                                   |
| Язык              | TypeScript: `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax` |
| Пакетный менеджер | pnpm (версия — в `package.json` → `packageManager`)                                                                          |
| Линтинг           | ESLint + `typescript-eslint` (`strict-type-checked`)                                                                         |
| Форматирование    | Prettier (`format:check` входит в `pnpm check`)                                                                              |
| Стили             | CSS Modules + `src/app/globals.css` (токены)                                                                                 |
| Тесты             | Vitest                                                                                                                       |
| Статьи            | Markdown через `unified` (конвейер ниже)                                                                                     |
| Подсветка кода    | `shiki` (на сервере при сборке)                                                                                              |
| Диаграммы         | `mermaid` (клиент, лениво)                                                                                                   |
| Валидация         | `zod` (devDependency)                                                                                                        |

Пакеты конвейера: `unified`, `remark-parse`, `remark-gfm`, `remark-rehype`, `rehype-slug`, `rehype-callouts`, `rehype-katex`, `hast-util-to-jsx-runtime`, `unist-util-visit`, `image-size`, `server-only`.

## 2. Скрипты

```json
{
  "dev": "next dev",
  "build": "next build",
  "lint": "eslint .",
  "typecheck": "tsc --noEmit",
  "test": "vitest run",
  "format": "prettier --write .",
  "format:check": "prettier --check .",
  "check": "pnpm format:check && pnpm lint && pnpm typecheck && pnpm build && pnpm test"
}
```

`pnpm check` — единая команда проверки, выполняется и в CI. Сборка идёт **до** тестов: так проверки готовой статики (`src/app/build.test.ts`) видят свежий `out/`, а не артефакт прошлого запуска. Версия Node едина для CI и разработки (`.nvmrc`, `engines`). `src/content/articles` и `public` исключены из Prettier (контент ведётся в Obsidian, `public` — вендорные файлы).

## 3. Конфигурация Next.js

```ts
const nextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BUILD_YEAR: String(new Date().getFullYear()) },
}
```

- Запрещено в `next.config`: `redirects()`, `rewrites()`, `headers()`, `basePath`, `assetPrefix`.
- Запрещено в коде (требует сервера): route handlers (кроме статических GET с `dynamic = 'force-static'`), server actions, `cookies()`/`headers()`, middleware, `revalidate`/ISR, `dynamicParams = true`, серверный loader `next/image`.
- `SITE_YEAR` читает `NEXT_PUBLIC_BUILD_YEAR` **через точку** (`process.env.NEXT_PUBLIC_BUILD_YEAR`) — только такая запись подставляется Next.js.
- `SITE_URL` читает `NEXT_PUBLIC_SITE_URL` (без завершающего слеша: хвостовые слеши срезаются), фолбэк — текущий домен. Пример — в `.env.example`.

## 4. Архитектура (слои)

```
app → content → features → shared
```

- `app` — маршруты, layout, шапка, ошибки/404. Импортирует всё.
- `content` — контент и метаданные. Импортирует `features` и `shared`, не импортирует `app`. Код проектов `src/content/projects/<slug>/**` импортирует **только `shared`**.
- `features` — `collection`, `articles`, `links`. Только `shared`; фичи не импортируют друг друга и не импортируют `content` (нужное передаётся параметрами).
- `shared` — `PaneLoader`, `Footer`, `InView`, `CanvasHost`, `VisuallyHidden`, `ErrorScreen`, хуки хоста, `host/palette` (токены темы), `cx`, `theme` (инициализация и переключение темы), SEO.
- `node:fs` — только в `features/articles/lib/` и `src/content/articles.source.ts` (выполняется при сборке).

Фича `collection` — браузер коллекции (теги, фильтрация, список, `SplitLayout`). Playground и Articles используют её одинаково; различаются данные, базовый путь и содержимое правой области.

## 5. Модель данных

```ts
interface EntryMeta {
  slug: string // ^[a-z0-9]+(-[a-z0-9]+)*$
  title: string // 1..120, без переносов
  description: string // 1..300, без переносов
  createDate: string // YYYY-MM-DD
  updateDate: string // YYYY-MM-DD, >= createDate
  tags: readonly [string, ...string[]] // a-z0-9-, без повторов
}
```

- Проекты: `src/content/projects.ts` — `{ meta, load: () => import(...) }`.
- Виджеты статей: `src/content/widgets.ts` — `{ slug, load }` (без меты, `load` — общий тип `Loader`).
- Статьи: `src/content/articles.meta.ts`.
- Ссылки: `src/content/links.ts` — `{ title, description, url }`.
- Схемы — `src/content/schema.ts` (zod).

## 6. Вёрстка

- Токены — в `globals.css`: `--bg`, `--fg`, `--muted`, `--border`, `--accent`, `--code-bg`, `--callout-*`, `--space-*`, `--radius`, `--header-h`, `--brand-w`, `--font-*`, `--surface-*`, `--logo-*`. Тёмная тема в `:root`, светлая — `:root[data-theme='light']`.
- Неровный фон проектов — `background: var(--surface)`: радиальный блик + градиент, значения — производные от `--bg`/`--fg`; части доступны как `--surface-glow`, `--surface-top`, `--surface-bottom`. Для canvas-сцен есть `--surface-deep`: в тёмной теме заметно темнее `--bg`, в светлой — слегка серый (`#e8e6e2`), чтобы сцена отличалась от белого `--bg`.
- `SplitLayout` (feature collection) — сетка `var(--brand-w) / 1fr` (та же колонка, что у бренда в шапке); правая область Playground (проп `app`) — `height: calc(100dvh - var(--header-h)); overflow: hidden`.
- `--brand-w` — ширина колонки бренда в шапке, от неё начинается навигация. Страница Links на десктопе использует тот же отступ (`calc(var(--brand-w) + var(--space-3))`), поэтому список начинается там же, где подписи разделов; на мобильных контент снова центрируется.
- Прокрутка: Playground — правая область; Articles/Links — окно.
- Мобильные — через атрибут `data-has-selection` (CSS-переключение, без user-agent и JS-проверок ширины). На мобильных `.aside` получает `min-height: calc(100dvh - var(--header-h))`, поэтому футер (`margin-top: auto`) прижат к нижнему краю экрана, а не к концу короткого списка.
- Проза — `features/articles/ui/Prose.module.css` (селекторы `.prose …`), колонка `max-width: 64rem`, `h2–h6` с `scroll-margin-top`.
- Проекты Playground — те же токены: DOM/SVG-часть через CSS Modules, литералы только для собственной палитры (см. требования). Токены для canvas и клиентских диаграмм читает `shared/lib/host/palette` (`readHostTokens`, `onThemeChange`) и обновляется при смене `data-theme`.
- Тема — `src/shared/lib/theme.ts`: ключ `theme` в `localStorage`, `THEME_INIT_SCRIPT` (инлайн-скрипт в `<head>`, чтобы не было вспышки), единый store (`getTheme`/`subscribeTheme`/`toggleTheme`) с одним `MutationObserver`, хук `useTheme` (`useSyncExternalStore`) и `theme-color`, который обновляется из токена `--bg`. Иконка переключателя выбирается CSS по `:root[data-theme]`; React хранит только состояние `aria-pressed`. На `<48rem` название бренда скрыто, навигация прокручивается внутри себя, чтобы страница не получала горизонтальный скролл.

## 7. Фильтрация по тегам

- Чистая логика в `features/collection/lib/`: теги по первому появлению, фильтрация (AND, порядок сохраняется), разбор `?tags=` (неизвестные игнорируются, дубликаты/пустые отбрасываются), поиск записи по `slug`.
- `CollectionList` — презентационный компонент без хуков: теги-кнопки (`aria-pressed`) + список ссылок с описаниями.
- `FilteredCollection` читает `?tags=` через `useSearchParams`, обязательно обёрнут в `Suspense` (иначе падает статический экспорт). Fallback — настоящий список (не скелетон): тот же `CollectionList` без фильтра, теги неинтерактивные.
- Клик по тегу пишет выбор в общий store (`features/collection/lib/tagsStore.ts`) и заменяет `?tags=` через `history.replaceState`: фильтрация мгновенная, RSC-запроса на клик нет. `useSearchParams` остаётся только входом для навигации Next (переход в запись, back/forward). Пустой результат — «No matches».
- Выбранные теги сохраняются при переходе на запись: ссылки списка строятся через `entryHref(basePath, slug, selectedTags)` (`/playground/<slug>/?tags=a,b`), а `← Back` (`BackLink`) читает тот же store. Так фильтр не сбрасывается при открытии проекта/статьи и после возврата.

## 8. Markdown-конвейер статей

````
<slug>.md
  → remark-parse → remark-gfm
  → remarkArticleRules   (проверки + ```project → узел gnozila-project)
  → remark-rehype
  → rehypeUnwrapProject  (поднимает gnozila-project из обёртки <pre>)
  → rehype-slug          (id заголовков → якоря)
  → rehype-katex         (математика)
  → rehypeFixMathml      (валидный MathML для <msub> и т.п.)
  → rehype-callouts      ({ theme: 'obsidian' })
  → rehypeMedia          (размеры, вид медиа)
  → hast-util-to-jsx-runtime (карта компонентов)
````

- `parseArticle` (в `features/articles/lib/parse.ts`) используют и страница при сборке, и тесты — правила проверяются одинаково, ошибки указывают файл и строку.
- `remarkArticleRules` бросает ошибку (file:line) на: h1, HTML, `[[`, неверное медиа (`/media_articles/<имя>`, `^[a-z0-9][a-z0-9._-]*$`, расширение поддерживается, файл существует) — и для картинок, и для обычных ссылок на медиа; неверный блок `project` (`slug` обязателен и входит в список, `height` — целое 100–2000, тело пустое).
- `rehypeMedia`: `parseImageAlt(alt)` (`текст|300`, `текст|300x200`), `mediaKind` (image/video/audio/document), размеры изображений через `image-size` (против сдвигов вёрстки), `pdf` становится ссылкой со скачиванием. Если рядом с файлом лежат варианты `<имя>-<ширина>w.<ext>` (png/jpg/jpeg/webp/avif), в разметку попадают `srcSet`/`sizes`, а исходный файл добавляется в набор на своей натуральной ширине. Варианты коммитятся в `public/media_articles/` под общим правилом имён.
- Подсветка кода — `CodeBlock` (shiki) с двумя темами сразу: в разметке остаются `--shiki-light`/`--shiki-dark`, а нужную палитру выбирает тема сайта (`.prose` в `Prose.module.css`).
- Карта компонентов (`features/articles/render.tsx`): `pre → CodeBlock`, `img → ArticleMedia`, `gnozila-project → Project`.

## 9. Запуск проектов

- Canvas-проекты — через `shared/ui/CanvasHost`: создаёт `<canvas>`, следит за размером (`ResizeObserver`), крутит `requestAnimationFrame` только пока холст виден, вкладка активна и нет `prefers-reduced-motion`. Фабрика `createSketch(canvas, host)`.
- DOM/SVG-проекты — через хуки `shared/lib/host` (`useElementSize`, `useActive`, `useAnimationFrame`, `useNow`, `useVisible`). Прямые `requestAnimationFrame`/`ResizeObserver`/`IntersectionObserver` в проектах запрещены линтером.
- Встраивание в статью — `<Project slug height />` внутри `InView` (монтируется при первом пересечении видимости, `rootMargin: 200px`).
- Клавиатура: canvas/terminal/gallery-проекты (`ascii-collection`, `game-of-life-on-toroid-gpu`, `strange-attractors`, `imposing-clocks`) вешают `keydown` на `window` и снимают его в `dispose`/`destroy`; фокус на холст не требуется. `spoc-emulator` проверяет фокус внутри экрана (`inGuestFocus`), `parasocial-silly-cat` и `smil-test` используют обычный фокус кнопок/форм. Подсказка Game of Life закрывается глобальными `H`/`Escape` или кликом по фону; отдельной кнопки закрытия и перевода фокуса нет. В статье глобальные клавиши действуют, пока блок смонтирован.
- Legacy-приложения в iframe не запускаются: перед встраиванием проект переписывается на React (CanvasHost или хуки хоста) и оформляется токенами сайта. Vanilla-JS код допустим только как промежуточный этап портирования внутри `src/content/projects/<slug>/` (послабления — в `AGENTS.md`), в Playground и статью попадает только React-версия.
- SMIL-тест — нативный React-проект: тексты вопросов и ключи — в `src/content/projects/smil-test/data/`, чистая логика — в `lib/` (`score.ts`, `answers.ts`, `extraScales.ts`), UI — в `ui/`. Профиль рисуется SVG вместо Flot; формат `localStorage` и экспорта совместим с legacy (`smil_answers_v1`).
- ASCII Collection — типизированный движок + React-хост. `engine.ts` (`createAsciiEngine`) хранит состояние, реестр программ, `localStorage` и собирает `ProgramOutput`; DOM/rAF/listeners живут в `index.tsx`. `types.ts` описывает `Program`, `Panel`, `AppContext` и структурный экран: `GridScreen`/`TextScreen`/`ArtScreen`, `Row`/`Segment`. `core.ts` — чистые утилиты, `buildRows`/`textToRows` (без HTML-строк и `dangerouslySetInnerHTML`), `VGA`-символы помечаются `cw` (1ch). `ui/TerminalView.tsx` рендерит сегменты, крупный слой вкладок и `kind: 'art'`. Программы `programs/*` возвращают экран, а не строку. Арты лежат в `ascii-arts.txt` и импортируются через `?raw` (webpack `asset/source`, правило в `next.config.ts`), ссылки — в `ascii-links.ts`; данные синхронные, без `fetch`. Шрифт `WebPlus_IBM_VGA_8x16.woff` — в `public/projects/ascii-collection/`. Ключи `localStorage` (`ascii_os_*`) и формат состояния не менялись.
- Imposing Clocks — React-проект: `index.tsx` управляет галереей и глобальными клавишами, `ui/*` — пять SVG-часов, `lib/time.ts`/`lib/sun.ts`/`lib/leaflet.ts` — чистая логика, восход/закат с `AbortController` и fallback, Leaflet с cleanup `map.remove()`. Стили — `index.module.css`, Leaflet-селекторы через `:global`. Плавные часы (`Sunrise/Sunset`, `Rotary`, `Retrograde`, `Orbit`) используют `useAnimationFrame`; крупные статические SVG обновляют только `transform`/координаты через refs, `Binary` — `useNow`. `M`/`Esc` и мобильные тапы сохранены. Часовой пояс и sun times кэшируются в `sessionStorage` по координатам и дате (`lib/sunCache.ts`), поэтому возврат в галерею не повторяет внешние запросы.
- SPoC стартует сразу при открытии: `libv86.js`, образ дискеты, BIOS и wasm грузятся параллельно, промис скрипта кэшируется. `paceBoot` опрашивает экран каждые 10 мс и приостанавливает эмуляцию на заставке (3 с) и служебных сообщениях (1 с), чтобы экраны загрузки не проскакивали; после первой формы эмулятор работает без остановок.
- Parasocial: AudioContext создаётся и аудио декодируется только после первого жеста; ассеты EEK догружаются лениво, `init` отменяется при размонтировании.
- Проект не обращается к серверу; внешние данные — только клиентский `fetch` или `public/`.
- Тема: DOM/SVG-проекты переключаются автоматически через CSS-токены. Canvas-проекты берут палитру из `shared/lib/host/palette` (`readHostTokens`): 2D-холсты заливают фон с `ctx.globalAlpha`, WebGL — `gl.clearColor` из распарсенного токена. `onThemeChange` (подписка на единый theme-store) перерисовывает кадр; `getComputedStyle` не вызывается внутри `frame`.
- Загрузка — `PaneLoader` через опцию `loading` у `next/dynamic`; ошибки — общий `shared/ui/ErrorScreen` (+ `error.tsx` разделов).

### Компромиссы при создании проектов

Допустимые послабления при переносе проектов на сайт; всё, что не перечислено, — нарушение.

| Ситуация                                                                                                                                         | Допустимый костыль                                                   | Граница                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Арт-визуализация, эмулятор прибора, симулятор                                                                                                    | Собственная палитра                                                  | Фиксированной может быть только содержательная часть; подписи, подсказки и панели управления — на токенах сайта |
| Сборка на webpack                                                                                                                                | `ascii-arts.txt?raw` через правило `asset/source` в `next.config.ts` | При переходе на Turbopack — `raw-loader` в `turbopack.rules` либо перенос артов в модуль                        |
| Встраивание legacy-приложения в iframe допустимым компромиссом не является: проект переписывается на React до появления в Playground или статье. |

## 10. SEO

- `shared/lib/seo.ts`: `pageMetadata` (canonical со слешем, без query/fragment, `title` не пустой), `toCanonicalPath`; адрес сайта — `SITE_URL` из `NEXT_PUBLIC_SITE_URL` (фолбэк — текущий домен).
- `sitemap.ts`, `robots.ts` — статические (`dynamic = 'force-static'`).
- Статьи: `article:published_time` / `article:modified_time`.

## 11. Тесты

- Юнит-тесты чистой логики — рядом с кодом (`*.test.ts`): коллекция/теги/фильтр/`?tags=`/`urlWithTags`, `normalizeUrl`, `parseImageAlt`, `mediaKind`/`isSupportedMedia` (включая pdf), `computeBufferSize`, `toCanonicalPath`, правила `remarkArticleRules` (включая pdf и ссылки на медиа), `pageMetadata`, `cx`, `rehypeFixMathml`, `rehypeUnwrapProject`, `imageVariants`, zod-схемы (календарные даты), контраст токенов темы, ASCII-оболочка (`core`, `launcher`, `settings` — включая hover после возврата из панели, `snake`), Game of Life (восстановление, кисти, соседи), 3D-математика (`render3d`), время и солнце в `imposing-clocks/lib` (включая `sunCache`), подсчёт и импорт/экспорт SMIL (включая parity-фикстуры из legacy).
- `src/content/meta.test.ts` — zod-схемы на реальных манифестах (форматы полей, непустые списки, уникальность `title`/`slug`, уникальность `url` после нормализации, `updateDate ≥ createDate`).
- `src/content/integrity.test.ts` (читает ФС, в бандл не попадает): папки проектов/виджетов совпадают со слагами (у каждой `index.tsx`), статьи проходят `parseArticle` с реальными слагами и медиа (включая поддерживаемые расширения), имена медиа `^[a-z0-9][a-z0-9._-]*$`, файлы в `public/` ≤ 50 МБ, есть `.nojekyll`.
- `src/app/build.test.ts` (после `pnpm build`, иначе пропускается): корень редиректит на `/playground/` без JS, страницы всех проектов и статей существуют, локальные ассеты из HTML на месте. Если `out/` старше исходников, проверки пропускаются — иначе `pnpm test` без сборки проверял бы устаревший артефакт.
- Вручную после деплоя: `/sitemap.xml`, `/robots.txt`, исходный HTML статьи (`<h1>`, canonical, `og:*`), `/` → `/playground/`, 404, сброс прокрутки, мобильная раскладка.

## 12. Деплой: GitHub Pages

- `pnpm build` создаёт `out/` (HTML, JS, CSS, медиа), который публикуется на GitHub Pages. Изменение контента = коммит в `main` = автоматическая сборка и публикация.
- `.github/workflows/deploy.yml`: push в `main` → `pnpm install --frozen-lockfile` → `pnpm check` → upload-pages-artifact (`out/`) → deploy-pages.
- Настройка: Settings → Pages → Source = **GitHub Actions**; включить «Enforce HTTPS».
- `.env.example` документирует `NEXT_PUBLIC_SITE_URL`; в CI переменная не нужна — работает фолбэк из `src/shared/config/site.ts`.
- `.nojekyll` в `public/` обязателен: без него Pages игнорирует папки с `_` в начале (а `_next` — именно такая).
