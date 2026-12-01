# Решения (ADR): индекс

Полные записи — в [adr/](adr/README.md). Правила ведения и шаблон — в [adr/README.md](adr/README.md) и [adr/TEMPLATE.md](adr/TEMPLATE.md).

| ADR                                         | Решение                                               | Статус     | Дата       |
| ------------------------------------------- | ----------------------------------------------------- | ---------- | ---------- |
| [0001](adr/0001-global-keys.md)             | Глобальные клавиши проектов без focus-gate            | superseded | 2026-11-30 |
| [0002](adr/0002-ascii-structured-screen.md) | Структурированный экран ASCII вместо HTML-строк       | accepted   | 2026-11-30 |
| [0003](adr/0003-tags-without-rsc.md)        | Фильтры по тегам без RSC-навигации                    | accepted   | 2026-11-30 |
| [0004](adr/0004-article-prefetch.md)        | Префетч статей оставляем полным                       | accepted   | 2026-11-30 |
| [0005](adr/0005-spoc-boot.md)               | SPoC стартует сразу, экраны загрузки притормаживаются | accepted   | 2026-11-30 |
| [0006](adr/0006-static-export.md)           | Статический экспорт и GitHub Pages                    | accepted   | 2026-11-30 |
| [0007](adr/0007-content-registry.md)        | Реестр контента и dynamic import                      | accepted   | 2026-11-30 |
| [0008](adr/0008-theme-store.md)             | Тема: inline-скрипт и общий store                     | accepted   | 2026-11-30 |
| [0009](adr/0009-markdown-pipeline.md)       | Markdown-конвейер без frontmatter                     | accepted   | 2026-11-30 |
| [0010](adr/0010-tags-vocabulary.md)         | Теги в URL и закрытый словарь                         | accepted   | 2026-11-30 |
| [0011](adr/0011-key-arbiter.md)             | Арбитраж глобальных клавиш                            | accepted   | 2026-12-02 |

Изменение действующего решения оформляется новым ADR: новый получает `accepted` и `Supersedes`, старый — `superseded` и `Superseded by`. Править старую запись задним числом нельзя.

## Проверка мотивации ADR 0006–0010

Сверено с кодом 2026-12-02:

- **0006** — подтверждено: `next.config.ts` содержит `output: 'export'`, `trailingSlash: true`, `images.unoptimized: true`, без `basePath`; наличие `.nojekyll` проверяет `integrity.test.ts`.
- **0007** — подтверждено с уточнением: запись реестра имеет вид `{ meta, load }` (slug лежит в `meta`), а не `{ slug, load }`; `ProjectView` действительно использует `next/dynamic` с `ssr: false` и `PaneLoader`.
- **0008** — подтверждено: `THEME_INIT_SCRIPT` в `<head>`, ключ `theme`, один `MutationObserver` на приложение, `theme-color` берётся из `--bg`.
- **0009** — подтверждено с уточнением: кроме перечисленных плагинов конвейер содержит `rehypeUnwrapProject` и `rehypeFixMathml`; синхронность списка с `IMPLEMENTATION.md` проверяет `docs.test.ts`.
- **0010** — подтверждено: `src/content/tags.ts` — закрытые словари, `?tags=` пишется через `history.replaceState`, `useSearchParams` — вход навигации, схема и `docs.test.ts` сверяют словарь с `AUTHORING.md`.
