'use client'

import { Footer } from '@/shared/ui/Footer/Footer'
import styles from './ErrorScreen.module.css'

interface ErrorScreenProps {
  reset: () => void
  /** Краткое описание ошибки; показывается под общей фразой. */
  detail?: string
  /** Футер нужен страницам внутри основного layout (у /playground и /articles он в колонке). */
  withFooter?: boolean
}

/** Общий экран ошибки раздела: сообщение, причина и кнопка повтора. */
export function ErrorScreen({ reset, detail, withFooter = false }: ErrorScreenProps) {
  return (
    <div className={styles.wrap}>
      <div className={styles.content}>
        <p lang="en">Something went wrong</p>
        {detail ? <p className={styles.detail}>{detail}</p> : null}
        <button lang="en" type="button" onClick={reset} className={styles.button}>
          Try again
        </button>
      </div>
      {withFooter && <Footer />}
    </div>
  )
}
