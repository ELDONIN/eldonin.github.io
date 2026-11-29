/** Склеивает имена классов, пропуская пустые значения (CSS-модули дают `string | undefined`). */
export function cx(...classes: readonly (string | false | null | undefined)[]): string {
  return classes.filter((value): value is string => Boolean(value)).join(' ')
}
