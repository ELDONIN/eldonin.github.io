# Roadmap

## Новые проекты

- Сайт: разложение вращать курсором, чтобы время шло (овощи → рыба → животное → человек).
- Сайт: вырезать органы из живого человека.
- Сайт: бегать курсором за убегающим огоньком (при поимке — вспышка, огонёк ускоряется).
- Обработчик изображений в стилях ASCII, dithering, halftone dots.
- Рендер STL-моделей в ASCII.

## Фиксы

- Отрисовка границ фигуры для читаемости.
- Визуальное отображение yaw и pitch.

## Технический долг

- Полная типизация оставшихся legacy-портов: `// @ts-nocheck` в `ascii-collection/programs/gameoflife.ts`, `ascii-collection/programs/render3d.ts` и `imposing-clocks/clock.ts`. Оболочка ASCII (`core`, `settings`, `launcher`, `main`, `types`, панели `arts`/`color`/`reset`, `snake`) уже типизирована; blanket-`eslint-disable` убран, разрешён только точечный список `no-unsafe-*` с причиной.
- Turbopack и `?raw`: импорт `ascii-arts.txt?raw` держится на webpack-правиле в `next.config.ts`. При переходе на Turbopack — `raw-loader` через `turbopack.rules` либо перенос артов в модуль.

## Возможно

- Опросы, чат посетителей, счётчик посетителей.
- Пиксельный курсор на сайте.
