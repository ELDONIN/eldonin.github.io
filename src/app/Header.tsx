'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useSelectedLayoutSegment } from 'next/navigation'
import { LOGO_PATH, LOGO_RADIUS, LOGO_TRANSFORM, LOGO_VIEW_BOX } from '@/shared/config/logo'
import { cx } from '@/shared/lib/cx'
import { onThemeChange } from '@/shared/lib/host/palette'
import { toggleTheme } from '@/shared/lib/theme'
import styles from './Header.module.css'

const NAV = [
  { href: '/playground/', label: 'Playground', segment: 'playground' },
  { href: '/articles/', label: 'Articles', segment: 'articles' },
  { href: '/links/', label: 'Links', segment: 'links' },
] as const

function currentTheme(): 'dark' | 'light' {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

export function Header() {
  const segment = useSelectedLayoutSegment()
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')

  // Тема живёт в data-theme на <html>; кнопка лишь сообщает её состояние.
  useEffect(() => {
    const update = () => {
      setTheme(currentTheme())
    }
    update()
    return onThemeChange(update)
  }, [])

  return (
    <header className={styles.header} lang="en">
      <div className={styles.inner}>
        <Link href="/playground/" className={styles.brand}>
          <svg className={styles.logo} viewBox={LOGO_VIEW_BOX} aria-hidden="true" focusable="false">
            <g transform={LOGO_TRANSFORM} stroke="none">
              <circle cx="1280" cy="1280" r={LOGO_RADIUS} fill="var(--logo-bg)" />
              <path fill="var(--logo-star)" d={LOGO_PATH} />
            </g>
          </svg>
          <span className={styles.name}>Gnozila</span>
        </Link>
        <nav className={styles.nav} aria-label="Main">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={styles.link}
              data-active={segment === item.segment ? 'true' : undefined}
              aria-current={segment === item.segment ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <button
          type="button"
          className={styles.themeBtn}
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          aria-pressed={theme === 'light'}
        >
          {/* Тёмная тема — показываем солнце, светлая — луну (переключение в CSS). */}
          <svg
            className={cx(styles.themeIcon, styles.iconSun)}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="5" />
            <line x1="12" y1="1" x2="12" y2="3" />
            <line x1="12" y1="21" x2="12" y2="23" />
            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
            <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
            <line x1="1" y1="12" x2="3" y2="12" />
            <line x1="21" y1="12" x2="23" y2="12" />
            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
            <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
          </svg>
          <svg
            className={cx(styles.themeIcon, styles.iconMoon)}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
          </svg>
        </button>
      </div>
    </header>
  )
}
