# Решения (ADR): индекс

Полные записи — в [adr/](adr/README.md). Правила ведения и шаблон — в [adr/README.md](adr/README.md) и [adr/TEMPLATE.md](adr/TEMPLATE.md).

| ADR                                         | Решение                                               | Статус   | Дата       |
| ------------------------------------------- | ----------------------------------------------------- | -------- | ---------- |
| [0001](adr/0001-global-keys.md)             | Глобальные клавиши проектов без focus-gate            | accepted | 2026-11-30 |
| [0002](adr/0002-ascii-structured-screen.md) | Структурированный экран ASCII вместо HTML-строк       | accepted | 2026-11-30 |
| [0003](adr/0003-tags-without-rsc.md)        | Фильтры по тегам без RSC-навигации                    | accepted | 2026-11-30 |
| [0004](adr/0004-article-prefetch.md)        | Префетч статей оставляем полным                       | accepted | 2026-11-30 |
| [0005](adr/0005-spoc-boot.md)               | SPoC стартует сразу, экраны загрузки притормаживаются | accepted | 2026-11-30 |
| [0006](adr/0006-static-export.md)           | Статический экспорт и GitHub Pages                    | accepted | 2026-11-30 |
| [0007](adr/0007-content-registry.md)        | Реестр контента и dynamic import                      | accepted | 2026-11-30 |
| [0008](adr/0008-theme-store.md)             | Тема: inline-скрипт и общий store                     | accepted | 2026-11-30 |
| [0009](adr/0009-markdown-pipeline.md)       | Markdown-конвейер без frontmatter                     | accepted | 2026-11-30 |
| [0010](adr/0010-tags-vocabulary.md)         | Теги в URL и закрытый словарь                         | accepted | 2026-11-30 |

Изменение действующего решения оформляется новым ADR: новый получает `accepted` и `Supersedes`, старый — `superseded` и `Superseded by`. Править старую запись задним числом нельзя.
