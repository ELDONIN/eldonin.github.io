# SMIL test

- Нативный React-проект: тексты вопросов и ключи — `data/`, чистая логика — `lib/` (`score.ts`, `answers.ts`, `extraScales.ts`), UI — `ui/`.
- Профиль рисуется SVG вместо legacy Flot.
- Формат `localStorage` и экспорта совместим с legacy: `smil_answers_v1`.
- Прогресс и навигация по вопросам доступны с клавиатуры; диалоги используют `role="dialog"`/`aria-modal`.
- Parity-фикстуры импорта/экспорта проверяются тестами.
