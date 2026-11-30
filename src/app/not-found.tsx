import type { Metadata } from 'next'
import Link from 'next/link'
import { Footer } from '@/shared/ui/Footer/Footer'
import styles from './not-found.module.css'

export const metadata: Metadata = {
  robots: { index: false },
}

/**
 * 404 (docs/REQUIREMENTS.md § 12): центрированный блок под шапкой, крупный код
 * ошибки и единственный выход — Playground. Страница статическая, без клиентского JS.
 */
export default function NotFound() {
  return (
    <div className={styles.wrap}>
      <div className={styles.body}>
        <div className={styles.inner}>
          <p className={styles.code}>404</p>
          <h1 className={styles.title} lang="en">
            Page not found
          </h1>
          <p className={styles.text} lang="en">
            The address may be mistyped, or the page has moved.
          </p>
          <Link href="/playground/" className={styles.link} lang="en">
            Go to Playground
          </Link>
        </div>
      </div>
      <Footer />
    </div>
  )
}
