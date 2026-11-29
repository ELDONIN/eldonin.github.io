import styles from './PaneLoader.module.css'

export function PaneLoader() {
  return (
    <div className={styles.loader} lang="en" role="status" aria-live="polite">
      Loading…
    </div>
  )
}
