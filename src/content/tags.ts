/** Закрытые словари тегов (docs/AUTHORING.md § Теги). */
export const PROJECT_TAGS = ['gallery', 'visualization', 'simulator', 'other', 'test'] as const
export const ARTICLE_TAGS = ['experiment', 'history'] as const

export type ProjectTag = (typeof PROJECT_TAGS)[number]
export type ArticleTag = (typeof ARTICLE_TAGS)[number]
