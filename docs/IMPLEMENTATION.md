# Реализация

Документ описывает, **как устроено сейчас**. Целевые требования — в [REQUIREMENTS.md](REQUIREMENTS.md); если факт расходится с целью, это задача в [ROADMAP.md](ROADMAP.md). Архитектура и токены — в [ARCHITECTURE.md](ARCHITECTURE.md).

## 1. Стек

| Роль              | Выбор                                                                                                                                                     |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Фреймворк         | Next.js (App Router, `output: 'export'`), React 19                                                                                                        |
| Язык              | TypeScript, strict + `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`                               |
| Пакетный менеджер | pnpm (версия в `package.json` → `packageManager`)                                                                                                         |
| Node              | 26 (`.nvmrc`, `engines`)                                                                                                                                  |
| Стили             | CSS Modules + токены в `src/app/globals.css`                                                                                                              |
| Контент           | Markdown через `unified`; метаданные — zod                                                                                                                |
| Статьи            | `remark-parse`, `remark-gfm`, `remark-math`, `remark-rehype`, `rehype-slug`, `rehype-katex`, `rehype-callouts`, `hast-util-to-jsx-runtime`, `server-only` |
| Медиа             | `image-size`, собственный `rehypeMedia`                                                                                                                   |
| Код               | `shiki` (на сервере при сборке)                                                                                                                           |
| Диаграммы         | `mermaid` (клиент, лениво)                                                                                                                                |
| Карты             | `leaflet` (клиент, лениво)                                                                                                                                |
| WebP-экспорт      | `@jsquash/webp` (libwebp wasm, lossless, ленивый импорт)                                                                                                  |
| Тесты             | Vitest                                                                                                                                                    |
| Линт/формат       | ESLint + `typescript-eslint` (`strict-type-checked`), Prettier                                                                                            |
| Валидация         | `zod` (devDependency)                                                                                                                                     |

## 2. Скрипты

| Скрипт                              | Что делает                                               |
| ----------------------------------- | -------------------------------------------------------- |
| `pnpm dev`                          | локальная разработка                                     |
| `pnpm build`                        | статический экспорт в `out/`                             |
| `pnpm lint`                         | ESLint                                                   |
| `pnpm typecheck`                    | `tsc --noEmit`                                           |
| `pnpm test`                         | Vitest                                                   |
| `pnpm format` / `pnpm format:check` | Prettier                                                 |
| `pnpm check`                        | `format:check` → `lint` → `typecheck` → `build` → `test` |

Сборка идёт до тестов: `src/app/build.test.ts` проверяет свежий `out/`. Если `out/` старше исходников, проверки статики пропускаются. Отдельных скриптов-проверок не создаём.

Prettier игнорирует `node_modules`, `.next`, `out`, `references`, `public`, `src/content/articles`, `pnpm-lock.yaml`, `next-env.d.ts`.

## 3. Конфигурация Next.js

```ts
const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BUILD_YEAR: String(new Date().getFullYear()) },
  webpack(config) {
    config.module.rules.push({ test: /\.txt$/, resourceQuery: /raw/, type: 'asset/source' })
    return config
  },
}
```

- `SITE_YEAR` читает `NEXT_PUBLIC_BUILD_YEAR` через точку — только такая запись подставляется Next.js.
- `SITE_URL` читает `NEXT_PUBLIC_SITE_URL` (хвостовые слеши срезаются), фолбэк — `https://eldonin.github.io`. Пример — в `.env.example`.
- Правило `asset/source` нужно для `import text from './arts/foo.txt?raw'` в ASCII-коллекции.
- Правило `asset/resource` для `.wasm` эмитит lossless-энкодер `@jsquash/webp` в `out/_next/static/media`; файл грузится только при первом экспорте, копия в `public/` не нужна.
- Запрещено в `next.config`: `redirects()`, `rewrites()`, `headers()`, `basePath`, `assetPrefix`.
- Запрещено в коде: серверные функции, `cookies()`, `headers()`, middleware, ISR, динамические route handlers. Допустимы статические metadata routes с `dynamic = 'force-static'` (sitemap, robots).

## 4. Структура

Полная карта модулей, слои и правила импортов — в [ARCHITECTURE.md](ARCHITECTURE.md). Здесь не дублируем.

## 5. Контент и метаданные

- `src/content/projects.ts` — реестр проектов: `meta` + `load`.
- `src/content/widgets.ts` — реестр виджетов: `slug` + `load`, без метаданных.
- `src/content/articles.meta.ts` — метаданные статей.
- `src/content/links.ts` — ссылки.
- `src/content/tags.ts` — закрытые словари `PROJECT_TAGS` и `ARTICLE_TAGS`.
- `src/content/schema.ts` — zod-схемы: `projectMetaSchema`, `articleMetaSchema`, `linkEntrySchema`.
- `src/content/types.ts` — `Loader`, `ProjectEntry`.
- `src/content/ArticleBody.tsx` — рендер статьи.
- `src/content/Project.tsx` — блок встраивания в статью (`height` по умолчанию 400).
- `src/content/ProjectView.tsx` / `WidgetView.tsx` — `next/dynamic` с `ssr: false`.

Поля записи: `slug`, `title`, `description`, `createDate`, `updateDate`, `tags`. Лимиты и авторские правила — в [AUTHORING.md](AUTHORING.md).

## 6. Вёрстка и тема

- `SplitLayout` — сетка `var(--brand-w) / 1fr`; левая колонка sticky, высота `calc(100dvh - var(--header-h))`, футер прижат к низу.
- Правая область Playground (`app`) — flex-колонка высотой `calc(100dvh - var(--header-h)); overflow: hidden`; `← Back` занимает `--back-h`, проект — остаток высоты через `.pane`, поэтому снизу нет пустой полосы; проект прокручивает себя сам.
- Мобильные — через `data-has-selection` (CSS, без JS-проверок ширины): на списке видна левая колонка, на детали — `← Back` с нижним разделителем (`border-bottom`) и деталь на всю оставшуюся высоту; `.aside` получает `min-height`, футер прижат к низу.
- `--back-h` — высота мобильной кнопки «Назад»; `--brand-w` — колонка бренда, от неё же начинается контент Links на десктопе.
- Статьи и Links прокручиваются окном. `Prose` — `max-width: 64rem`, `h2–h6` с `scroll-margin-top`; длинные URL и слова переносятся (`overflow-wrap: break-word`), чтобы страница не уезжала по горизонтали.
- `@media print`: скрываются шапка, колонка и `← Back`; высота Playground снимается.
- 404 — центрированный под шапкой блок без карточки: крупный моно-`404`, подпись и ссылка на Playground; футер внизу, клиентского JS нет.
- Корень (`/`) — мета-редирект на `/playground/`; запасная ссылка визуально скрыта, чтобы не мелькать до перехода, и остаётся доступной скринридеру и клавиатуре.
- Тема: `src/shared/lib/theme.ts` — ключ `theme` в `localStorage`, `THEME_INIT_SCRIPT` в `<head>`, единый store (`getTheme`/`subscribeTheme`/`toggleTheme`) с одним `MutationObserver`, хук `useTheme` (`useSyncExternalStore`), `theme-color` из `--bg`.
- Иконка переключателя выбирается CSS по `:root[data-theme]`; React хранит только `aria-pressed`. На `<48rem` название бренда скрыто, навигация прокручивается внутри себя.
- Токены и их назначение — в [ARCHITECTURE.md](ARCHITECTURE.md).

## 7. Фильтрация по тегам

- `FilteredCollection` читает `?tags=` через `useSearchParams` и обязательно обёрнут в `Suspense`.
- Fallback — настоящий список без фильтра (`CollectionList` без `onTagToggle`), теги неинтерактивны.
- Клик по тегу пишет выбор в общий store (`tagsStore`) и заменяет `?tags=` через `history.replaceState`: RSC-запроса нет.
- `useSearchParams` остаётся входом для навигации Next и back/forward.
- Ссылки записей строятся через `entryHref(basePath, slug, selectedTags)` (`/playground/<slug>/?tags=a,b`); `BackLink` читает тот же store, поэтому фильтр не сбрасывается.
- Неизвестные теги отбрасываются (`keepKnownTags`); дубликаты и пустые значения — тоже.

## 8. Markdown-конвейер статей

```text
remarkParse
→ remarkGfm
→ remarkMath
→ remarkArticleRules
→ remarkRehype
→ rehypeUnwrapProject
→ rehypeSlug
→ rehypeKatex
→ rehypeFixMathml
→ rehypeCallouts
→ rehypeMedia
→ renderArticle (hast-util-to-jsx-runtime)
```

- Frontmatter, h1, HTML и wikilinks запрещены; ошибка указывает файл и строку.
- `remarkArticleRules` проверяет блок `project`, медиа и ссылки; `rehypeMedia` подставляет реальные размеры через `image-size`. Респонсивных вариантов нет: одно изображение — один файл, `srcset`/`sizes` не формируются ([AUTHORING.md](AUTHORING.md)).
- `rehypeFixMathml` чинит MathML после KaTeX: оператор в индексе (`\min`, `\max`) не должен давать лишних детей у `msub`/`msup`.
- `rehype-slug` даёт заголовкам `id`; `rehype-callouts` — Obsidian-тема.
- Компоненты разметки: `pre → CodeBlock`, `img → ArticleMedia`, `gnozila-project → Project`.
- `CodeBlock` — серверный; для `lang === 'mermaid'` рендерит клиентский `Mermaid`, для языков из `LANGS` — shiki с двумя темами (`--shiki-light`/`--shiki-dark`), иначе обычный `<pre>`.
- `Mermaid` грузит библиотеку лениво через `InView`; до загрузки и при ошибке показывает исходник; палитра берётся из токенов и обновляется по `onThemeChange`.
- `ArticleMedia` — обычный `<img loading="lazy" decoding="async">`; `next/image` не используется, потому что изображения статичны.
- Картинки: `alt|300` и `alt|300x200` разбирает `parseImageAlt`; `|` без числа остаётся частью подписи.

## 9. Проекты и виджеты

- Контракт и чеклист — в [PROJECTS.md](PROJECTS.md); частные заметки — в `docs/projects/`.
- Canvas — `shared/ui/CanvasHost` + `createSketch`; DOM/SVG — хуки `shared/lib/host` (`useElementSize`, `useActive`, `useAnimationFrame`, `useNow`, `useVisible`, `useGlobalKeys`). Жестовая математика pinch — `shared/lib/host/pinch`.
- Прямые `requestAnimationFrame`/`ResizeObserver`/`IntersectionObserver` запрещены линтером в `src/content/projects/**` и `src/content/widgets/**`.
- Встраивание в статью — `<Project slug height />` внутри `InView` (`rootMargin: 200px`); после первого появления блок не размонтируется.
- Проект не обращается к серверу; внешние данные — клиентский `fetch` или файлы в `public/`.
- Сторонние библиотеки проектов — npm-пакеты из allowlist `src/architecture.test.ts`; грузятся ленивым `import()` в эффекте, стили пакета импортируются в клиентском компоненте.
- Legacy-политика: в Playground и статью попадает только React-версия; iframe не используется. Промежуточный vanilla-этап — локально, вне коммита.
- Тяжёлые проекты грузятся через `next/dynamic` (`ssr: false`) и `PaneLoader`; SPoC дополнительно грузит v86/образ параллельно.
- Глобальные клавиши идут через арбитр `shared/lib/host/keys` (`claimGlobalKeys`, `useGlobalKeys`): один `keydown`-слушатель на страницу и один активный владелец (ADR 0011). `spoc-emulator` принимает клавиши только при фокусе внутри экрана.
- `image-processor` — статичная обработка изображения: собственный canvas с зумом/панорамой перерисовывается по состоянию (без rAF), чистая логика в `lib/`, lossless WebP через ленивый wasm-энкодер; сохранение — File System Access API с fallback на `download`.

## 10. SEO

- Единая сборка метаданных — `pageMetadata` в `shared/lib/seo.ts`: canonical без query/fragment, `og:url`, `og:site_name`, `og:locale=ru_RU`, `twitter:card=summary_large_image`, `/og.png` 1200×630.
- `layout.tsx` задаёт `metadataBase` и шаблон `%s · Gnozila`; страницы разделов используют `absoluteTitle`, где нужно.
- Статья: `openGraph.type = 'article'` с `publishedTime`/`modifiedTime`.
- 404: `robots: { index: false }`.
- `sitemap.ts` и `robots.ts` — статические metadata routes (`dynamic = 'force-static'`); sitemap содержит разделы и все записи, корень не входит.
- `theme-color` создаётся в `theme.ts` из `--bg` и обновляется при смене темы.
- Целевой контракт по страницам — в [REQUIREMENTS.md](REQUIREMENTS.md).

## 11. Тесты

Стратегия и ручной QA — в [TESTING.md](TESTING.md). Ключевое:

- `src/content/meta.test.ts` — схемы, закрытые теги, уникальность `title`/`slug`, URL ссылок.
- `src/content/integrity.test.ts` — папки ↔ слаги, `parseArticle`, медиа, внутренние ссылки/якоря, `.nojekyll`, лимит 50 МБ.
- `src/app/build.test.ts` — после сборки: редирект корня, страницы, локальные ассеты во всех HTML.
- `src/architecture.test.ts` — слои и относительные импорты.
- `src/content/docs.test.ts` — docs-as-code: токены, конвейер, теги, расширения, ссылки/якоря.
- `src/app/globals.test.ts` — контраст токенов; `src/app/logo.test.ts` — геометрия логотипа.
- Юнит-тесты чистой логики лежат рядом с модулями.

`node:fs` в тестах разрешён; в runtime-коде — только в `features/articles/lib/` и `content/articles.source.ts`.

## 12. Деплой

- GitHub Actions `.github/workflows/deploy.yml`: push в `main` или ручной запуск → `pnpm install --frozen-lockfile` → `pnpm check` → публикация `out/` на GitHub Pages.
- `.nojekyll` в `public/` обязателен: без него Pages игнорирует папки с `_`.
- `NEXT_PUBLIC_SITE_URL` в CI не нужен: работает фолбэк `https://eldonin.github.io`.
- Изменение контента = коммит в `main` = автоматическая сборка и публикация.

## 13. Текущие ограничения

- Перф-бюджеты не проверяются в CI: замеры — в §14, ручная сверка перед релизом.
- `FALLBACK_COLORS` в `Mermaid.tsx` — задокументированное исключение из правила токенов.
- Мобильный интерактив проектов — best effort; матрица ограничений — в [PROJECTS.md](PROJECTS.md) §11.

Актуальные задачи и критерии готовности — в [ROADMAP.md](ROADMAP.md).

## 14. Перф-бюджеты

Замер 2026-12-02 по статической сборке (`out/`): сумма gzip-размеров JS, которые страница подгружает сразу. Lighthouse/DevTools в среде сборки недоступны — LCP/CLS меряются вручную в браузере перед релизом.

| Страница                | JS сразу, gzip | Бюджет   | Состояние                      |
| ----------------------- | -------------- | -------- | ------------------------------ |
| `/articles/`, `/links/` | 150 КБ         | ≤ 200 КБ | в норме                        |
| `/playground/`          | 263 КБ         | ≤ 200 КБ | превышен                       |
| `/articles/<slug>/`     | 150–269 КБ     | ≤ 200 КБ | превышен при встроенных блоках |
| `/playground/<slug>/`   | 266 КБ         | ≤ 200 КБ | превышен                       |

- Главный вклад — общий клиентский чанк `9457` (116 КБ gzip), который подгружается на страницах-деталях и в `/playground/`; следующий по размеру — 54 КБ и 47 КБ.
- Цели из [REQUIREMENTS §9](REQUIREMENTS.md): начальный JS ≤ ~200 КБ gzip, LCP ≤ 2,5 с на среднем мобильном, CLS ≈ 0. Расхождение по JS зафиксировано, оптимизация — отдельная задача.
- Тяжёлый проект: SPoC догружает по требованию `libv86.js` 352 КБ, `v86.wasm` 1,8 МБ, `nasa-spoc.img` 1,5 МБ, BIOS 164 КБ и фото 128 КБ — около 3,9 МБ, к начальному JS не относится.
- `image-processor` догружает wasm-энкодер WebP (281 КБ без SIMD, 346 КБ SIMD) только при первом экспорте; к начальному JS это не относится.
- Перезамеряйте перед крупными релизами: `du`/`gzip` по `out/_next/static` или Lighthouse в браузере; автоматического CI-бюджета нет (REQUIREMENTS §9).
