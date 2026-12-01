// Spaced repetition, a small SM-2 variant (the algorithm Anki started from).
import { addDays } from './dates'

export interface Card {
  id: string
  topicId?: string
  front: string
  back: string
  created: string
  due: string
  interval: number // days
  ease: number // 1.3+
  reps: number
  lapses: number
}

export type Grade = 'again' | 'hard' | 'good' | 'easy'

export function newCard(front: string, back: string, today: string, topicId?: string): Card {
  return {
    id: crypto.randomUUID(),
    topicId,
    front,
    back,
    created: today,
    due: today,
    interval: 0,
    ease: 2.5,
    reps: 0,
    lapses: 0,
  }
}

export function schedule(card: Card, grade: Grade, today: string): Card {
  let { interval, ease, reps, lapses } = card
  if (grade === 'again') {
    lapses += 1
    reps = 0
    interval = 1
    ease = Math.max(1.3, ease - 0.2)
  } else {
    reps += 1
    if (grade === 'hard') ease = Math.max(1.3, ease - 0.15)
    if (grade === 'easy') ease += 0.15
    if (reps === 1) interval = grade === 'easy' ? 3 : 1
    else if (reps === 2) interval = grade === 'hard' ? 3 : grade === 'easy' ? 8 : 6
    else {
      const mult = grade === 'hard' ? 1.2 : grade === 'easy' ? ease * 1.3 : ease
      interval = Math.max(interval + 1, Math.round(interval * mult))
    }
  }
  return { ...card, interval, ease, reps, lapses, due: addDays(today, interval) }
}

export function previewInterval(card: Card, grade: Grade, today: string): string {
  const n = schedule(card, grade, today).interval
  return n < 30 ? `${n}d` : n < 365 ? `${Math.round(n / 30)}mo` : `${(n / 365).toFixed(1)}y`
}
