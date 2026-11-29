'use client'

import { Footer } from '@/shared/ui/Footer/Footer'
import styles from './ErrorScreen.module.css'

interface ErrorScreenProps {
  reset: () => void
  /** Футер нужен страницам внутри основного layout (у /playground и /articles он в колонке). */
  withFooter?: boolean
}

/** Общий экран ошибки раздела: сообщение и кнопка повтора. */
export function ErrorScreen({ reset, withFooter = false }: ErrorScreenProps) {
  return (
    <div className={styles.wrap}>
      <div className={styles.content}>
        <p lang="en">Something went wrong</p>
        <button lang="en" type="button" onClick={reset} className={styles.button}>
          Try again
        </button>
      </div>
      {withFooter && <Footer />}
    </div>
  )
}
