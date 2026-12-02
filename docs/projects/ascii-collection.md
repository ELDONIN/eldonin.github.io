# ASCII Collection

- Движок: `engine.ts` (`createAsciiEngine`) хранит состояние, реестр программ, `localStorage` и собирает `ProgramOutput`.
- Типы: `types.ts` — `Program`, `Panel`, `AppContext`, `GridScreen`/`TextScreen`/`ArtScreen`, `Row`/`Segment`.
- Чистые утилиты: `core.ts`; `buildRows`/`textToRows` не используют HTML-строки и `dangerouslySetInnerHTML`.
- React-хост: `index.tsx`; рендер — `ui/TerminalView.tsx` (сегменты, `GridLayer`, `kind: 'art'`).
- Программы `programs/*` возвращают экран, а не строку.
- Арты: `ascii-arts.txt`, импорт через `?raw` (webpack `asset/source` в `next.config.ts`); ссылки — `ascii-links.ts`.
- Шрифт `WebPlus_IBM_VGA_8x16.woff` — в `public/projects/ascii-collection/`.
- Ключи `localStorage` (`ascii_os_*`) и формат состояния не менялись.
- Доступность: терминал — `role="application"` с именем и sr-only инструкцией (`aria-describedby`): стрелки выбирают пункт меню, Enter запускает, Esc выходит, колесо и клик работают мышью. Клавиши приходят через арбитр `shared/lib/host/keys`.

## Мобильный режим

- Раскладка выбирается по размеру терминала, а не по CSS-ширине окна: `compact = cols < 120 || rows < 34` (`resolveLauncherLayout` в `launcher.ts`).
- В компактном режиме нет левой панели: сверху одна строка `ASCII COLLECTION`, под ней горизонтальные вкладки высотой 3 строки (48 px), контент занимает всю ширину. В запущенной программе сверху остаётся полоса с `MENU` и вкладками.
- `contentOffsetRows` в `AppContext` сдвигает игровое поле под верхнюю полосу; `getTerminalCell` и hit-зоны учитывают этот сдвиг. Десктопная раскладка не меняется.
- Тачем работают: вкладки и пункты меню, открытие арта, свайп-скролл списка артов, листание арта тапом по половине и возврат по `MENU`.
- В `programs/arts.ts` для компактного режима резервируется верхняя зона `MENU` (9 колонок × 3 строки); `ArtScreen.touchAction = 'none'`.
- Вкладка `ARTS` отдаёт `GridScreen.touchAction = 'none'`, чтобы вертикальный свайп прокручивал арты, а не страницу.
- В статье для ASCII Collection рекомендуется `height` не меньше 640: при 400 px остаётся 25 строк, а играм после compact-режима нужен запас.

### Ограничения P1

- Snake, Game of Life и Render3D по-прежнему управляются клавиатурой и мышью; touch-контролы для них — отдельная задача в [ROADMAP](../ROADMAP.md).
- Color change с кастомным именем/hex требует клавиатуры; виртуальная клавиатура — отдельная задача.
- При очень низком контейнере (альбомная ориентация телефона) возможна обрезка игрового блока; приоритет — портретная ориентация и Playground.
