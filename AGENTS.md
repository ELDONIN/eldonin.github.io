# AGENTS.md

Правила для AI-агентов. Сначала прочитайте [docs/README.md](docs/README.md); цель — [REQUIREMENTS.md](docs/REQUIREMENTS.md), факт — [IMPLEMENTATION.md](docs/IMPLEMENTATION.md). При расхождении правы требования.

## Обязательно

- Единственная команда проверки — `pnpm check`: `format:check` → `lint` → `typecheck` → `build` → `test`. Перед завершением любой правки запускайте её и добивайтесь нуля ошибок. Отдельных скриптов-проверок не создавайте.
- Не меняйте `slug` существующих проектов/статей/виджетов и имена тегов после публикации — ломаются URL.
- Медиа статей — только `public/media_articles/`, имена `^[a-z0-9][a-z0-9._-]*$`. Расширения и лимит 50 МБ — в [AUTHORING.md](docs/AUTHORING.md).
- Меняете поведение или контракт — обновите соответствующий документ в том же изменении.
- Известные расхождения docs и кода — задача в [ROADMAP.md](docs/ROADMAP.md), а не повод ослабить требование.
- `references/` — локальные материалы, не часть сайта и не в git.
- `tools/` — вспомогательные Python-скрипты автора (`cp437_ocr.py` — арты, `media_articles/media_articles.py` — фото из своей папки → анонимные WebP, оригиналы удаляются). В сборку сайта не входят; контракт медиа — [AUTHORING.md](docs/AUTHORING.md).

## Архитектура

- Слои: `app → content → features → shared`. Полная таблица — [ARCHITECTURE.md](docs/ARCHITECTURE.md).
- `src/content/projects/**` и `src/content/widgets/**` импортируют `shared`, файлы своей папки и npm-пакеты из allowlist (`src/architecture.test.ts`).
- `features` не импортируют друг друга и `content`; `shared` не знает о верхних слоях.
- `node:fs` — только в `features/articles/lib/`, `content/articles.source.ts` и тестах `*.test.ts`.
- Прямые `requestAnimationFrame`/`ResizeObserver`/`IntersectionObserver` в проектах и виджетах запрещены линтером: используйте `CanvasHost` и `shared/lib/host`. Прямой `window.addEventListener('keydown', …)` — тоже: клавиши идут через арбитр `shared/lib/host/keys` (ADR 0011), исключение — `spoc-emulator` с фокусом внутри экрана.

## Контент

- Статья — Markdown в `src/content/articles/<slug>.md`. Запрещено: frontmatter, `#`, HTML, `[[wikilinks]]`.
- Встраивание проекта/виджета — ` ```project slug=<slug> height=<px> `; `height` 100–2000, дефолт 400; `slug` только из реестра.
- Теги — закрытые словари `src/content/tags.ts`; проект и статья имеют разные наборы.
- Даты используются в SEO/sitemap, но не отображаются в UI.
- Полный контракт — [AUTHORING.md](docs/AUTHORING.md).

## Проекты

- В Playground и статью попадает только React-версия; iframe и legacy-приложение не встраиваются.
- Canvas — `shared/ui/CanvasHost`; DOM/SVG — хуки `shared/lib/host`; тема — токены сайта.
- Клавиатура: глобальные слушатели на `window` с cleanup; `preventDefault` только для обработанных клавиш; `spoc-emulator` — исключение по фокусу.
- Контракт, доступность, reduced motion и чеклист — [PROJECTS.md](docs/PROJECTS.md).

## Стиль

- Цвета и размеры — только токены из `src/app/globals.css`; канонический список — [ARCHITECTURE.md](docs/ARCHITECTURE.md). Литералы допустимы в токенах, `favicon.svg` и собственной палитре проекта.
- Тёмная тема по умолчанию + светлая; выбор в `localStorage`, без вспышки.
- Один брейкпоинт — `48rem`.
- `:hover` — только в `@media (hover: hover)`; `:focus-visible` — у всех интерактивных элементов; без свечения.
- Английские элементы интерфейса — с `lang="en"`.

## Тесты

- Чистая логика — `*.test.ts` рядом с кодом.
- Целостность — `src/content/meta.test.ts`, `src/content/integrity.test.ts`, `src/app/build.test.ts`.
- Архитектура — `src/architecture.test.ts`; документация — `src/content/docs.test.ts`.
- Стратегия, ручной QA и порядок проверки — [TESTING.md](docs/TESTING.md).

## Матрица проверки

| Правило                                                       | Линтер | Тест     | Ревью |
| ------------------------------------------------------------- | ------ | -------- | ----- |
| Слои и импорты                                                | да     | да       | —     |
| rAF/ResizeObserver/IntersectionObserver в проектах и виджетах | да     | —        | —     |
| Прямой `window` `keydown` в проектах и виджетах               | да     | —        | —     |
| Закрытые теги                                                 | —      | да       | —     |
| Медиа, ссылки, якоря, размер 50 МБ                            | —      | да       | —     |
| Токены и docs                                                 | —      | да       | —     |
| Свечение, «пепельная» палитра, уместность палитры проекта     | —      | —        | да    |
| Доступность диалогов и canvas-инструкций                      | —      | частично | да    |
| Reduced motion                                                | —      | —        | да    |

«Частично» означает, что автоматика ловит не всё; не считайте зелёный `pnpm check` доказательством доступности.

## Перед завершением

1. `pnpm check` — зелёный.
2. Обновлены docs, если изменился контракт/поведение.
3. Нет новых нарушений слоёв, литералов, `@ts-nocheck`, blanket `eslint-disable`.
4. Для контента — чеклист статьи; для проекта — чеклист проекта.
5. Если остался пробел — задача в ROADMAP с критерием готовности.
