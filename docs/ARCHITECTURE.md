# Архитектура

Стабильная структура проекта: слои, границы импортов, карта модулей, потоки данных и токены. Конкретный стек, сборка и деплой — в [IMPLEMENTATION.md](IMPLEMENTATION.md). Целевые требования — в [REQUIREMENTS.md](REQUIREMENTS.md).

## 1. Слои и границы импортов

```text
app → content → features → shared
```

| Слой                          | Может импортировать                                     | Не может импортировать                      |
| ----------------------------- | ------------------------------------------------------- | ------------------------------------------- |
| `src/app`                     | всё                                                     | —                                           |
| `src/content`                 | `content`, `features`, `shared`                         | `app`                                       |
| `src/content/projects/<slug>` | `shared`, файлы своего проекта, npm-пакеты из allowlist | `app`, `content`, `features`, чужие проекты |
| `src/content/widgets/<slug>`  | `shared`, файлы своего виджета, npm-пакеты из allowlist | `app`, `content`, `features`, чужие виджеты |
| `src/features/<name>`         | `shared`, файлы своей фичи                              | `app`, `content`, другие фичи               |
| `src/shared`                  | `shared`                                                | `app`, `content`, `features`                |

Правила проверяются двумя способами:

- ESLint `@typescript-eslint/no-restricted-imports` — для alias-импортов `@/...`;
- `src/architecture.test.ts` — для относительных импортов и для случаев, которые не видит ESLint.

Сторонние библиотеки проектов и виджетов — npm-пакеты из allowlist (`react`, `react-dom`, `leaflet`, `@jsquash/webp`) в `src/architecture.test.ts`. `@jsquash/webp` — lossless-энкодер WebP на wasm: импортируется лениво и эмитится webpack как ассет, а не копируется в `public/`. Копия библиотеки в `public/` допустима только для пропатченных или непубликуемых файлов (v86 в `spoc-emulator`).

Тестовые файлы (`*.test.ts`, `*.test.tsx`) исключены из проверки слоёв: тесты могут импортировать проверяемый код и читать ФС.

`node:fs` разрешён только в `src/features/articles/lib/`, `src/content/articles.source.ts` и в тестах `*.test.ts` (они читают реальные файлы контента). В клиентском и серверном runtime-коде других слоёв `node:fs` быть не должно.

## 2. Карта модулей

```text
src/
├── app/                    # маршруты, layout, шапка, ошибки, 404, sitemap/robots
├── content/                # реестры контента и компоненты его отображения
│   ├── projects.ts         # реестр Playground
│   ├── widgets.ts          # реестр виджетов статей
│   ├── articles.meta.ts    # метаданные статей
│   ├── links.ts            # ссылки
│   ├── tags.ts             # закрытые словари тегов
│   ├── schema.ts           # zod-схемы
│   ├── articles.source.ts  # чтение .md (node:fs, при сборке)
│   ├── ArticleBody.tsx     # статья: parseArticle → renderArticle
│   ├── Project.tsx         # блок встраивания в статью
│   ├── ProjectView.tsx     # dynamic import проекта Playground
│   ├── WidgetView.tsx      # dynamic import виджета статьи
│   ├── articles/           # Markdown-статьи
│   ├── projects/<slug>/    # код проектов Playground
│   └── widgets/<slug>/     # код виджетов статей
├── features/               # переиспользуемая логика
│   ├── collection/         # теги, фильтрация, список, SplitLayout, BackLink
│   ├── articles/           # Markdown-конвейер, Prose, CodeBlock, Mermaid, Media
│   └── links/              # список ссылок
├── shared/                 # общее, не знает о верхних слоях
│   ├── config/             # SITE_URL, SITE_NAME, SITE_YEAR, геометрия логотипа
│   ├── lib/host/           # хуки хоста, размеры, палитра, арбитр клавиш, тап- и pinch-жесты
│   ├── lib/                # cx, theme, useTheme, seo
│   └── ui/                 # CanvasHost, Footer, InView, PaneLoader, ErrorScreen
└── types/                  # глобальные объявления (*.d.ts)
```

## 3. Потоки данных

### Статья

```text
src/content/articles/<slug>.md
  → articles.source.ts (node:fs, только при сборке)
  → parseArticle (features/articles/lib/parse.ts)
  → renderArticle (features/articles/render.tsx)
  → ArticleBody → Prose
```

Конвейер и его проверки описаны в [IMPLEMENTATION.md](IMPLEMENTATION.md). Компоненты разметки: `pre → CodeBlock`, `img → ArticleMedia`, `gnozila-project → Project`.

### Проект и виджет

```text
projects.ts / widgets.ts (slug + load)
  → ProjectView / WidgetView (next/dynamic, ssr: false)
  → src/content/projects/<slug>/index.tsx
  → CanvasHost или DOM/SVG-компоненты
```

`Project` в статье монтирует блок через `InView` при первом пересечении видимости. Проект Playground монтируется сразу после выбора в списке.

### Коллекция и теги

```text
entries → SplitLayout → FilteredCollection → CollectionList
                      ↘ tagsStore (useSyncExternalStore)
```

Выбранные теги живут в `?tags=`. Запись идёт через `history.replaceState`, чтение — через `useSearchParams` и `BackLink`. Это убирает RSC-запрос на клик по тегу.

### Тема

```text
THEME_INIT_SCRIPT → data-theme на <html> → CSS-токены
                                      ↘ palette.readHostTokens() для canvas
                                      ↘ theme-color из --bg
```

DOM/SVG-проекты переключаются CSS-токенами автоматически. Canvas-проекты и Mermaid подписываются на `onThemeChange` и перерисовываются при смене `data-theme`.

## 4. Токены темы

Единственный канонический список токенов. Значения задаются в `src/app/globals.css`; другие документы ссылаются сюда. Литералы цветов и размеров вне токенов запрещены, кроме собственной палитры проекта (см. [PROJECTS.md](PROJECTS.md)), `FALLBACK_COLORS` в `Mermaid.tsx` и статического `public/favicon.svg`.

| Токен               | Назначение                          |
| ------------------- | ----------------------------------- |
| `--bg`              | Фон страницы                        |
| `--fg`              | Основной текст                      |
| `--muted`           | Приглушённый текст                  |
| `--border`          | Границы и разделители               |
| `--accent`          | Акцент, ссылки, фокус               |
| `--code-bg`         | Фон кода и приподнятых поверхностей |
| `--callout-info`    | Цвет callout info                   |
| `--callout-success` | Цвет callout success                |
| `--callout-warn`    | Цвет callout warning                |
| `--callout-danger`  | Цвет callout danger                 |
| `--surface-glow`    | Блик неровного фона                 |
| `--surface-top`     | Верх градиента поверхности          |
| `--surface-bottom`  | Низ градиента поверхности           |
| `--surface`         | Готовый неровный фон поверхности    |
| `--surface-deep`    | Глубокий фон canvas-сцен            |
| `--logo-bg`         | Фон логотипа в шапке                |
| `--logo-star`       | Звезда логотипа в шапке             |
| `--header-h`        | Высота шапки                        |
| `--back-h`          | Высота кнопки «Назад» на мобильных  |
| `--brand-w`         | Ширина колонки бренда в шапке       |
| `--font-sans`       | Системный шрифт                     |
| `--font-mono`       | Моноширинный шрифт                  |
| `--space-1`         | Отступ 0.25rem                      |
| `--space-2`         | Отступ 0.5rem                       |
| `--space-3`         | Отступ 0.75rem                      |
| `--space-4`         | Отступ 1rem                         |
| `--space-6`         | Отступ 1.5rem                       |
| `--space-8`         | Отступ 2rem                         |
| `--radius`          | Радиус скругления                   |

## 5. Куда класть код

- Новый маршрут, layout, страница ошибки — `src/app`.
- Метаданные, реестр, статья, проект, виджет — `src/content`.
- Переиспользуемая логика без знания о конкретном контенте — `src/features`.
- Общий UI, хуки, тема, SEO, конфиг сайта — `src/shared`.
- Код проекта не импортирует `features` и `content`: ему доступен только `shared`.
- Прямые `requestAnimationFrame`, `ResizeObserver`, `IntersectionObserver` и `window.addEventListener('keydown', …)` в проектах и виджетах запрещены линтером: используйте `CanvasHost`, хуки `shared/lib/host` и арбитр `keys`.

## 6. Инварианты

- `output: 'export'`: никакой серверной логики, route handlers только статические GET, без `cookies()`/`headers()`/middleware/ISR.
- `slug` после публикации не меняется; URL — с завершающим слешем.
- Теги — закрытые словари из `src/content/tags.ts`.
- Статьи не содержат frontmatter, `h1`, HTML, `[[wikilinks]]`.
- Медиа статей — только `public/media_articles/`; тесты проверяют имена, существование и размер.
- Ссылки в статьях и документации проверяются тестами (`integrity.test.ts`, `docs.test.ts`).
