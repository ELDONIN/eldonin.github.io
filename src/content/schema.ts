import { z } from 'zod'

const slugSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
const tagSchema = z
  .string()
  .max(32)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
const dateSchema = z.string().refine(isCalendarDate)

/** Настоящая календарная дата: 2026-02-31 не проходит. */
function isCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  )
}
const noNewline = (s: string) => !s.includes('\n')

export const entryMetaSchema = z
  .object({
    slug: slugSchema,
    title: z.string().min(1).max(120).refine(noNewline),
    description: z.string().min(1).max(300).refine(noNewline),
    createDate: dateSchema,
    updateDate: dateSchema,
    tags: z.array(tagSchema).min(1),
  })
  .refine((e) => e.updateDate >= e.createDate)
  .refine((e) => new Set(e.tags).size === e.tags.length)

export const linkEntrySchema = z.object({
  title: z.string().min(1).refine(noNewline),
  description: z.string().min(1).refine(noNewline),
  url: z.string().regex(/^https?:\/\//),
})
