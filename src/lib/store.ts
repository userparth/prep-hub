import { useSyncExternalStore } from 'react'
import type { Card } from './srs'
import { toKey } from './dates'

export interface TopicState {
  done: boolean
  doneOn?: string
  problem: string
  solution: string
  tradeoffs: string
  usedAt: string
  projectLog: string
  links: string
}

export interface DayLog {
  routine: Record<string, boolean>
  minutes: number
  journal: string
}

export type RubricKey = 'requirements' | 'estimates' | 'hld' | 'deepDive' | 'tradeoffs' | 'communication'

export interface Mock {
  id: string
  date: string
  problem: string
  minutes: number
  scores: Record<RubricKey, number>
  missed: string
}

export interface Post {
  id: string
  date: string
  title: string
  url: string
}

export interface Settings {
  workMode: boolean // neutral look + vocabulary, silent timer
  blurOnLeave: boolean // blur when the window loses focus
  idleBlurSec: number // 0 = off
}

export const defaultSettings: Settings = { workMode: false, blurOnLeave: false, idleBlurSec: 0 }

export interface State {
  version: 1
  settings: Settings
  topics: Record<string, TopicState>
  days: Record<string, DayLog>
  checks: Record<string, boolean> // week extras and prep days
  cards: Card[]
  mocks: Mock[]
  posts: Post[]
  dateOverride?: string
}

const KEY = 'hld-prep-hub:v1'

const empty: State = { version: 1, settings: defaultSettings, topics: {}, days: {}, checks: {}, cards: [], mocks: [], posts: [] }

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      return { ...empty, ...parsed, settings: { ...defaultSettings, ...parsed.settings } }
    }
  } catch {
    /* fall through */
  }
  return empty
}

let state: State = load()
const listeners = new Set<() => void>()

export function getState(): State {
  return state
}

export function setState(update: (s: State) => State): void {
  state = update(state)
  localStorage.setItem(KEY, JSON.stringify(state))
  listeners.forEach((l) => l())
}

export function replaceState(next: State): void {
  setState(() => ({ ...empty, ...next, settings: { ...defaultSettings, ...next.settings } }))
}

export function resetState(): void {
  setState((s) => ({ ...empty, settings: s.settings }))
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useStore<T>(select: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => select(state))
}

// ---------- helpers ----------

export const emptyTopic: TopicState = {
  done: false,
  problem: '',
  solution: '',
  tradeoffs: '',
  usedAt: '',
  projectLog: '',
  links: '',
}

export const emptyDay: DayLog = { routine: {}, minutes: 0, journal: '' }

export function today(s: State = state): string {
  return s.dateOverride || toKey(new Date())
}

export function updateTopic(id: string, patch: Partial<TopicState>): void {
  setState((s) => ({
    ...s,
    topics: { ...s.topics, [id]: { ...emptyTopic, ...s.topics[id], ...patch } },
  }))
}

export function updateDay(key: string, patch: (d: DayLog) => Partial<DayLog>): void {
  setState((s) => {
    const cur = { ...emptyDay, ...s.days[key] }
    return { ...s, days: { ...s.days, [key]: { ...cur, ...patch(cur) } } }
  })
}

export function updateSettings(patch: Partial<Settings>): void {
  setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }))
}

export function toggleCheck(id: string): void {
  setState((s) => ({ ...s, checks: { ...s.checks, [id]: !s.checks[id] } }))
}

export function hasNotes(t?: TopicState): boolean {
  return !!t && !!(t.problem || t.solution || t.tradeoffs || t.usedAt)
}
