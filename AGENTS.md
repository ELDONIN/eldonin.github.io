# AGENTS.md

Правила и контекст для AI-ассистентов, работающих с этим репозиторием.

## Обязательно

- Требования — в `docs/REQUIREMENTS.md`, реализация — в `docs/IMPLEMENTATION.md`. При расхождении с кодом правильными считаются **требования**.
- Единственная команда проверки — `pnpm check` (format:check + lint + typecheck + build + test). Перед завершением любой правки запускай её и добивайся нуля ошибок. Отдельных скриптов-проверок не создавай.
- Не меняй `slug` существующих проектов/статей/виджетов после публикации — ломаются URL и ссылки.
- Медиа статей — только в `public/media_articles/`, имена `^[a-z0-9][a-z0-9._-]*$`. Поддерживаемые расширения: png, jpg, jpeg, gif, webp, avif, svg, mp4, webm, mp3, ogg, wav, m4a, pdf; прочее — ошибка сборки.
- Legacy-порты на vanilla JS (`src/content/projects/ascii-collection/programs/gameoflife.ts`, `src/content/projects/ascii-collection/programs/render3d.ts`, `src/content/projects/imposing-clocks/clock.ts`) допускают `// @ts-nocheck` и точечный список `@typescript-eslint/no-unsafe-*` с причиной. Остальная оболочка ASCII (`types.ts`, `core.ts`, `settings.ts`, `launcher.ts`, `main.ts`, `programs/arts.ts`, `programs/color.ts`, `programs/reset.ts`, `programs/snake.ts`) типизирована. Blanket `/* eslint-disable */` запрещён; полная типизация — в `docs/ROADMAP.md`.

## Архитектура (слои импортов)

```
app → content → features → shared
```

- `app` — маршруты, layout, шапка, страницы ошибок/404. Импортирует всё.
- `content` — контент и метаданные (`projects.ts`, `widgets.ts`, `articles.meta.ts`, `links.ts`, чтение статей). Импортирует `features` и `shared`, не импортирует `app`. Код проектов `src/content/projects/<slug>/**` импортирует **только `shared`**.
- `features` — переиспользуемая логика (`collection`, `articles`, `links`). Импортирует только `shared`; фичи не импортируют друг друга и не импортируют `content` — нужное передаётся параметрами.
- `shared` — общее (`CanvasHost`, `Footer`, `InView`, `PaneLoader`, `VisuallyHidden`, `ErrorScreen`, хуки хоста, `host/palette`, `cx`, `theme`, SEO). Ничего не знает о верхних слоях.
- `node:fs` — только в `features/articles/lib/` и `src/content/articles.source.ts` (выполняется при сборке).

## Контент

- **Статья** — Markdown в `src/content/articles/<slug>.md`. Запрещено: frontmatter, `#` (h1), HTML, `[[wikilinks]]`. Медиа — `/media_articles/<имя>`. Встраивание проекта/виджета — ` ```project slug=<slug> height=<px> `.
- **Проект (Playground)** — React-компонент. Canvas — через `shared/ui/CanvasHost` (фабрика `createSketch`); DOM/SVG — через хуки `shared/lib/host` (`useElementSize`, `useActive`), токены темы — `shared/lib/host/palette`. Прямое использование `requestAnimationFrame`/`ResizeObserver`/`IntersectionObserver` в `src/content/projects/**` запрещено линтером (исключение — `eslint-disable` с причиной). Legacy-проект перед встраиванием переписывается на React; iframe не используется.
- **Клавиатура проектов.** Проект выбирается мышью в левой колонке, фокус на его область не требуется. Canvas/terminal/gallery-проекты используют глобальные `window`-слушатели с обязательным cleanup; не менять на scoped-подход без обновления `docs/REQUIREMENTS.md`/`docs/IMPLEMENTATION.md` и явного решения. Исключения — формы, кнопки и `spoc-emulator` (проверка фокуса внутри экрана).
- **Виджет статьи** — `src/content/widgets/<slug>/index.tsx` (клиентский компонент; в реестре только `slug` и `load`, без меты). Встраивается блоком ` ```project `, в Playground не попадает.

## Стиль

- Цвета и размеры — только через токены из `src/app/globals.css` (`--bg`, `--fg`, `--muted`, `--border`, `--accent`, `--code-bg`, `--callout-*`, `--space-*`, `--radius`, `--header-h`, `--font-*`, `--surface-*`, `--logo-*`). Литералы не писать (кроме явно оговорённых для отдельных проектов).
- Тёмная тема по умолчанию + светлая (`:root[data-theme='light']`). Переключатель — в шапке, выбор хранится в `localStorage`.
- Проекты Playground по возможности используют те же токены и переключаются вместе с темой сайта; собственная палитра — только как часть замысла (см. `docs/REQUIREMENTS.md`).
- Один брейкпоинт: `48rem` (768px).
- `:hover` — только внутри `@media (hover: hover)`; `:focus-visible` у всех интерактивных элементов; без свечения (`text-shadow`/glow).

## Тесты

- Чистая логика — юнит-тесты рядом с кодом (`*.test.ts`).
- Целостность — `src/content/meta.test.ts` (zod-схемы на реальных манифестах) и `src/content/integrity.test.ts` (папки/файлы совпадают со слагами, статьи проходят парсер, файлы в `public/` не крупнее 50 МБ).
