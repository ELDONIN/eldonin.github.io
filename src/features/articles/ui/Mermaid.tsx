'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { onThemeChange, readHostTokens } from '@/shared/lib/host/palette'
import { InView } from '@/shared/ui/InView/InView'
import styles from './Mermaid.module.css'

type MermaidApi = (typeof import('mermaid'))['default']

/** Диаграмма Mermaid: исходник в <pre>, библиотека грузится лениво (docs/IMPLEMENTATION.md). */
export function Mermaid({ code }: { code: string }) {
  return (
    <InView fallback={<pre className={styles.source}>{code}</pre>}>
      <MermaidDiagram code={code} />
    </InView>
  )
}

/**
 * Запасная палитра: диаграмма успевает отрисоваться, пока токены темы ещё недоступны.
 * Единственное разрешённое исключение из правила «только токены» (docs/PROJECTS.md §4).
 */
const FALLBACK_COLORS = {
  background: '#0e0e11',
  foreground: '#e6e4e0',
  border: '#26262b',
  muted: '#94928d',
  codeBackground: '#15151a',
} as const

/** Палитра диаграммы повторяет токены сайта. */
function applyTheme(mermaid: MermaidApi): void {
  const tokens = readHostTokens()
  const background = tokens.background || FALLBACK_COLORS.background
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: 'base',
    themeVariables: {
      background,
      primaryColor: background,
      primaryTextColor: tokens.foreground || FALLBACK_COLORS.foreground,
      primaryBorderColor: tokens.border || FALLBACK_COLORS.border,
      lineColor: tokens.muted || FALLBACK_COLORS.muted,
      secondaryColor: tokens.codeBackground || FALLBACK_COLORS.codeBackground,
      tertiaryColor: background,
    },
  })
}

function MermaidDiagram({ code }: { code: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const ref = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [render, setRender] = useState(0)

  // Смена темы сайта — повод перерисовать диаграмму в новых цветах.
  useEffect(() => {
    return onThemeChange(() => {
      setRender((value) => value + 1)
    })
  }, [])

  useEffect(() => {
    let cancelled = false
    async function run() {
      try {
        const mermaid = (await import('mermaid')).default
        applyTheme(mermaid)
        const { svg } = await mermaid.render(`mermaid-${id}-${String(render)}`, code)
        if (!cancelled && ref.current) ref.current.innerHTML = svg
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e))
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [code, id, render])

  if (error) {
    return (
      <div className={styles.error} role="status">
        <pre className={styles.source}>{code}</pre>
        <p className={styles.message}>Mermaid: {error}</p>
      </div>
    )
  }

  return <div ref={ref} className={styles.diagram} />
}
