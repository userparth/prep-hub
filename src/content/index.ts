import type { Lesson } from './types'

const modules = import.meta.glob<{ default: Lesson }>('./lessons/*.ts', { eager: true })

export const LESSONS: Record<string, Lesson> = Object.fromEntries(
  Object.values(modules).map((m) => [m.default.topicId, m.default]),
)
