import type { ReactNode } from 'react'

// KaTeX нужен только странице статьи, а не списку статей.
import 'katex/dist/katex.min.css'

export default function ArticleLayout({ children }: { children: ReactNode }) {
  return children
}
