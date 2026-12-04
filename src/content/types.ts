import type { SourceId } from './sources'

export type Tone = 'client' | 'service' | 'data' | 'queue' | 'infra' | 'note'

export interface FlowNode {
  id: string
  label: string
  sub?: string
  col: number
  row: number
  tone?: Tone
}

export interface FlowEdge {
  from: string
  to: string
  label?: string
  dashed?: boolean
  both?: boolean
}

export interface SequenceStep {
  from: string
  to: string
  label: string
  dashed?: boolean
}

export type Diagram =
  | {
      kind: 'flow'
      nodes: FlowNode[]
      edges: FlowEdge[]
      groups?: { label: string; nodes: string[] }[]
      caption: string
    }
  | { kind: 'sequence'; actors: string[]; steps: SequenceStep[]; caption: string }
  | { kind: 'stack'; layers: { label: string; detail: string; tone?: Tone }[]; caption: string }

export interface Citation {
  source: SourceId
  at?: string
}

// Text fields accept a small Markdown subset: paragraphs, "- " bullets, `code`, **bold**, ``` fences.
export interface Lesson {
  topicId: string
  summary: string
  example: { title: string; body: string }
  internals: { heading: string; body: string }[]
  tradeoffs: string[]
  diagrams: Diagram[]
  practice: { q: string; a: string }[]
  exercise: string
  sources: Citation[]
}
