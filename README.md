# Gnozila

Статический сайт с интерактивными визуализациями (Playground), статьями (Articles) и ссылками (Links). React + Next.js App Router, статический экспорт, GitHub Pages.

## Быстрый старт

Требования: Node 26 (`.nvmrc`) и pnpm версии из `package.json` → `packageManager`.

```bash
corepack enable
pnpm install
pnpm dev
```

Откройте адрес из вывода Next.js. Для проверки production-сборки:

```bash
pnpm build
```

Результат — в `out/`.

## Команды

| Команда       | Назначение                                                  |
| ------------- | ----------------------------------------------------------- |
| `pnpm dev`    | разработка                                                  |
| `pnpm build`  | статический экспорт                                         |
| `pnpm check`  | обязательная проверка: format, lint, typecheck, build, test |
| `pnpm format` | Prettier                                                    |
| `pnpm test`   | Vitest                                                      |

Перед коммитом достаточно `pnpm check`. Отдельные скрипты-проверки не нужны.

## Документация

| Документ                                         | О чём                             |
| ------------------------------------------------ | --------------------------------- |
| [docs/README.md](docs/README.md)                 | индекс, порядок чтения, глоссарий |
| [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md)     | целевые требования                |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)     | слои, токены, потоки данных       |
| [docs/AUTHORING.md](docs/AUTHORING.md)           | статьи, медиа, теги, встраивание  |
| [docs/PROJECTS.md](docs/PROJECTS.md)             | контракт проекта/виджета          |
| [docs/TESTING.md](docs/TESTING.md)               | тесты и ручной QA                 |
| [docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md) | текущая реализация                |
| [docs/DECISIONS.md](docs/DECISIONS.md)           | ADR и почему так                  |
| [docs/ROADMAP.md](docs/ROADMAP.md)               | пробелы, долги, идеи              |
| [AGENTS.md](AGENTS.md)                           | жёсткие правила для AI-агентов    |

## Как добавить контент

- **Статья:** `src/content/articles/<slug>.md` + запись в `src/content/articles.meta.ts`. Правила — [AUTHORING.md](docs/AUTHORING.md).
- **Проект Playground:** `src/content/projects/<slug>/index.tsx` + реестр `src/content/projects.ts`. Контракт — [PROJECTS.md](docs/PROJECTS.md).
- **Виджет статьи:** `src/content/widgets/<slug>/index.tsx` + реестр `src/content/widgets.ts`.
- **Ссылка:** запись в `src/content/links.ts`.

`slug` после публикации не меняется. Медиа статей — только `public/media_articles/`.

## Деплой

Push в `main` запускает GitHub Actions: `pnpm install --frozen-lockfile` → `pnpm check` → публикация `out/` на GitHub Pages. Ручной запуск — `workflow_dispatch`. `.nojekyll` уже в `public/`.

## Локальные материалы

`references/` — справочные материалы, не часть сайта и не в git. Prettier/ESLint его игнорируют.

`tools/` — вспомогательные Python-скрипты автора, тоже не часть сайта: `cp437_ocr.py`
восстанавливает DOS-арты из скриншотов, `media_articles/media_articles.py` превращает фото
в своей папке в анонимные WebP и удаляет оригиналы. Описание — [tools/README.md](tools/README.md).
