import { ALL_TOPICS, PLAN, PREP_DAYS, WEEKS, type PrepDay, type Topic, type Week } from '../data/plan'
import { diffDays, isSunday, rangeKeys } from './dates'
import type { State } from './store'

export type Phase = 'before' | 'learning' | 'prep' | 'after'

export interface DayContext {
  phase: Phase
  week?: Week
  prepDay?: PrepDay
  sunday: boolean
  dayNumber: number // 1-based day of the whole plan
  totalDays: number
  focus?: Topic // next topic to work on
  behind: Topic[] // undone topics from earlier weeks
}

export function dayContext(s: State, key: string): DayContext {
  const totalDays = diffDays(PLAN.learningStart, PLAN.prepEnd) + 1
  const dayNumber = diffDays(PLAN.learningStart, key) + 1
  const phase: Phase =
    key < PLAN.learningStart ? 'before' : key <= PLAN.learningEnd ? 'learning' : key <= PLAN.prepEnd ? 'prep' : 'after'
  const week = WEEKS.find((w) => key >= w.start && key <= w.end)
  const prepDay = PREP_DAYS.find((d) => d.date === key)
  const done = (t: Topic) => !!s.topics[t.id]?.done
  const behind = week ? ALL_TOPICS.filter((t) => t.week < week.number && !done(t)) : []
  const focus =
    behind[0] ?? week?.topics.find((t) => !done(t)) ?? (phase === 'before' ? ALL_TOPICS[0] : undefined)
  return { phase, week, prepDay, sunday: isSunday(key), dayNumber, totalDays, focus, behind }
}

export function streak(s: State, todayKey: string): number {
  // consecutive days with logged minutes or a ticked routine item, ending today (or yesterday)
  const active = (k: string) => {
    const d = s.days[k]
    return !!d && (d.minutes > 0 || Object.values(d.routine).some(Boolean))
  }
  let n = 0
  let k = todayKey
  if (!active(k)) k = prevKey(k)
  while (active(k)) {
    n++
    k = prevKey(k)
  }
  return n
}

function prevKey(k: string) {
  const [y, m, d] = k.split('-').map(Number)
  const dt = new Date(y, m - 1, d - 1)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

export function totals(s: State, todayKey: string) {
  const topicsDone = ALL_TOPICS.filter((t) => s.topics[t.id]?.done).length
  const prepDone = PREP_DAYS.filter((d) => s.checks[`prep:${d.date}`]).length
  const minutes = Object.values(s.days).reduce((a, d) => a + (d.minutes || 0), 0)
  const elapsed = rangeKeys(PLAN.learningStart, PLAN.prepEnd).filter((k) => k <= todayKey).length
  const due = s.cards.filter((c) => c.due <= todayKey).length
  return {
    topicsDone,
    topicsTotal: ALL_TOPICS.length,
    prepDone,
    prepTotal: PREP_DAYS.length,
    minutes,
    targetMinutes: elapsed * PLAN.dailyMinutesTarget,
    due,
    cards: s.cards.length,
  }
}
