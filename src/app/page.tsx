import Link from 'next/link'
import { pageMetadata } from '@/shared/lib/seo'

export const metadata = pageMetadata({
  title: 'Gnozila',
  description: 'Интерактивные веб-визуализации, статьи и ссылки.',
  path: '/playground/',
  type: 'website',
  absoluteTitle: true,
})

/**
 * Корень сайта — статический редирект на Playground (docs/REQUIREMENTS.md § 1. Общее).
 * `redirect()` в статическом экспорте даёт пустую страницу ошибки до гидрации,
 * поэтому редирект задан мета-тегом: он работает и без JavaScript.
 */
export default function Page() {
  return (
    <>
      <meta httpEquiv="refresh" content="0; url=/playground/" />
      <p>
        <Link href="/playground/" lang="en">
          Go to Playground
        </Link>
      </p>
    </>
  )
}
