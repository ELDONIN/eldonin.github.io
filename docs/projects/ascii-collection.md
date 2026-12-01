# ASCII Collection

- Движок: `engine.ts` (`createAsciiEngine`) хранит состояние, реестр программ, `localStorage` и собирает `ProgramOutput`.
- Типы: `types.ts` — `Program`, `Panel`, `AppContext`, `GridScreen`/`TextScreen`/`ArtScreen`, `Row`/`Segment`.
- Чистые утилиты: `core.ts`; `buildRows`/`textToRows` не используют HTML-строки и `dangerouslySetInnerHTML`.
- React-хост: `index.tsx`; рендер — `ui/TerminalView.tsx` (сегменты, `GridLayer`, `kind: 'art'`).
- Программы `programs/*` возвращают экран, а не строку.
- Арты: `ascii-arts.txt`, импорт через `?raw` (webpack `asset/source` в `next.config.ts`); ссылки — `ascii-links.ts`.
- Шрифт `WebPlus_IBM_VGA_8x16.woff` — в `public/projects/ascii-collection/`.
- Ключи `localStorage` (`ascii_os_*`) и формат состояния не менялись.
- Доступность: терминал — `role="application"` с именем и sr-only инструкцией (`aria-describedby`): стрелки выбирают пункт меню, Enter запускает, Esc выходит, колесо и двойной клик работают мышью. Клавиши приходят через арбитр `shared/lib/host/keys`.
