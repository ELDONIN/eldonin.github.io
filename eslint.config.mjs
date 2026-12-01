import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FlatCompat } from '@eslint/eslintrc'
import tseslint from 'typescript-eslint'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const compat = new FlatCompat({ baseDirectory: __dirname })

export default [
  {
    ignores: [
      'node_modules/**',
      '.next/**',
      'out/**',
      // Локальные справочные материалы (не в git)
      'references/**',
      'public/**',
      'next-env.d.ts',
      'eslint.config.mjs',
      'vitest.config.mts',
    ],
  },
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: __dirname,
      },
    },
  },
  {
    // AGENTS.md: проекты не крутят собственные rAF/ResizeObserver/IntersectionObserver —
    // для этого есть CanvasHost, useElementSize и useActive. Исключения — построчно, с причиной.
    files: ['src/content/projects/**/*.{ts,tsx}', 'src/content/widgets/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.name='requestAnimationFrame']",
          message:
            'В проектах используйте CanvasHost/хуки хоста, а не прямой requestAnimationFrame (AGENTS.md).',
        },
        {
          selector: "CallExpression[callee.property.name='requestAnimationFrame']",
          message:
            'В проектах используйте CanvasHost/хуки хоста, а не прямой requestAnimationFrame (AGENTS.md).',
        },
        {
          selector: "NewExpression[callee.name='ResizeObserver']",
          message: 'В проектах используйте useElementSize, а не прямой ResizeObserver (AGENTS.md).',
        },
        {
          selector: "NewExpression[callee.property.name='ResizeObserver']",
          message: 'В проектах используйте useElementSize, а не прямой ResizeObserver (AGENTS.md).',
        },
        {
          selector: "NewExpression[callee.name='IntersectionObserver']",
          message:
            'В проектах используйте useActive/InView, а не прямой IntersectionObserver (AGENTS.md).',
        },
        {
          selector: "NewExpression[callee.property.name='IntersectionObserver']",
          message:
            'В проектах используйте useActive/InView, а не прямой IntersectionObserver (AGENTS.md).',
        },
        {
          selector:
            "CallExpression[callee.property.name='addEventListener'][callee.object.name='window'][arguments.0.value='keydown']",
          message:
            'Глобальные клавиши проекта идут через shared/lib/host/keys (ADR 0011). Исключение — spoc-emulator с фокусом внутри экрана.',
        },
      ],
    },
  },
  // AGENTS.md: слои app → content → features → shared. Нижние слои не знают о верхних.
  {
    files: ['src/shared/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/app/*', '@/content/*', '@/features/*'],
              message: 'shared не импортирует верхние слои (AGENTS.md, docs/ARCHITECTURE.md).',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/features/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/app/*', '@/content/*'],
              message: 'features импортирует только shared и себя (AGENTS.md).',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/features/collection/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/app/*', '@/content/*', '@/features/articles/*', '@/features/links/*'],
              message: 'Фичи не импортируют друг друга (AGENTS.md).',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/features/articles/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/app/*', '@/content/*', '@/features/collection/*', '@/features/links/*'],
              message: 'Фичи не импортируют друг друга (AGENTS.md).',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/features/links/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/app/*', '@/content/*', '@/features/collection/*', '@/features/articles/*'],
              message: 'Фичи не импортируют друг друга (AGENTS.md).',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/content/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/app/*'],
              message: 'content не импортирует app (AGENTS.md).',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/content/projects/**/*.{ts,tsx}', 'src/content/widgets/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/app/*', '@/content/*', '@/features/*'],
              message:
                'Код проекта/виджета импортирует только shared (AGENTS.md, docs/PROJECTS.md).',
            },
          ],
        },
      ],
    },
  },
]
