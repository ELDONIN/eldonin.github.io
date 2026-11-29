import styles from '../index.module.css'

/** CSS Modules хранит kebab-case имена как есть: helper не даёт забыть про скобки. */
export function s(...names: string[]): string {
  return names
    .flatMap((name) => name.split(/\s+/))
    .filter(Boolean)
    .map((name) => styles[name] ?? name)
    .join(' ')
}
