import { pageMetadata } from '@/shared/lib/seo'
import { VisuallyHidden } from '@/shared/ui/VisuallyHidden/VisuallyHidden'
import styles from './page.module.css'

export const metadata = pageMetadata({
  title: 'Playground',
  description: 'Интерактивные веб-визуализации.',
  path: '/playground/',
  type: 'website',
})

export default function Page() {
  return (
    <>
      <VisuallyHidden as="h1">Playground</VisuallyHidden>
      <p className={styles.empty} lang="en">
        Select a project
      </p>
    </>
  )
}
