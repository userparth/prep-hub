// Work mode: swaps interview / job-hunt wording for neutral "learning" wording,
// so the screen reads like ordinary engineering self-study to anyone nearby.
import { useStore } from './store'

const SWAPS: [RegExp, string][] = [
  [/HLD Prep Hub/g, 'Eng Notes'],
  [/System Design Interview – /g, 'System Design – '],
  [/HLD Mastery Plan/g, 'Design notes'],
  [/Phase 1 · Learning/g, 'Part 1 · Concepts'],
  [/Phase 2 · Interview prep/g, 'Part 2 · Case studies'],
  [/Phase 1: Learning/g, 'Concepts'],
  [/Phase 2: Interview prep/g, 'Case studies'],
  [/Pass system design interviews\./g, 'Apply it confidently in real design reviews.'],
  [/Interview framework/g, 'Design framework'],
  [/, plus stories about senior-level decisions you've made at work/g, ', plus decision write-ups'],
  [/Full mock interview\. Use the Mocks tab to time it and score yourself\./g, 'Full timed drill. Use the Drills tab to time it and score yourself.'],
  [/Mock interviews/g, 'Design drills'],
  [/mock interviews?/gi, 'design drills'],
  [/Mock scores/g, 'Drill scores'],
  [/Mock #/g, 'Drill #'],
  [/Mocks/g, 'Drills'],
  [/Mock/g, 'Drill'],
  [/mocks/g, 'drills'],
  [/mock/g, 'drill'],
  [/Interview prep/g, 'Practice'],
  [/interview prep/g, 'practice'],
  [/interviews?/gi, 'design review'],
  [/Short post \(LinkedIn or blog\)/g, 'Short write-up'],
  [/short post/g, 'short write-up'],
  [/Posts published/g, 'Write-ups'],
  [/Post title/g, 'Title'],
  [/URL \(LinkedIn \/ blog\)/g, 'Link'],
  [/Prep days done/g, 'Practice days done'],
  [/Prep routine/g, 'Practice routine'],
  [/^Prep$/g, 'Practice'],
]

export function neutral(text: string): string {
  return SWAPS.reduce((s, [re, to]) => s.replace(re, to), text)
}

export function useWorkMode(): boolean {
  return useStore((s) => s.settings.workMode)
}

/** Returns a translator: identity normally, neutral wording in work mode. */
export function useT(): (text: string) => string {
  const on = useWorkMode()
  return on ? neutral : (x) => x
}

// Resources that would look out of place on a work screen.
export const WORK_HIDDEN_RESOURCES = ['Pramp']
