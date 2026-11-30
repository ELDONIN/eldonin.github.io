import { customShape, polygonShape, superellipseShape, type WheelShape } from './wheel'

/** Группы форм: короткое имя и свои настройки, без перечисления фигур. */
export type FamilyId = 'polygon' | 'superellipse' | 'custom'

export interface ShapeFamily {
  readonly id: FamilyId
  readonly label: string
}

export const FAMILIES: readonly ShapeFamily[] = [
  { id: 'polygon', label: 'Polygon' },
  { id: 'superellipse', label: 'Superellipse' },
  { id: 'custom', label: 'Custom' },
]

/** Стартовые формы семейств; переключение групп не сбрасывает настройки. */
export const DEFAULT_SHAPES: Record<FamilyId, WheelShape> = {
  polygon: polygonShape(4),
  superellipse: superellipseShape(4, 1),
  /** Чередующиеся спицы дают четыре волны — дорога сразу наглядная. */
  custom: customShape([1.2, 0.9, 1.2, 0.9, 1.2, 0.9, 1.2, 0.9]),
}
