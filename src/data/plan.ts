// The study plan, taken from "HLD Mastery Plan: Dec 1 – Feb 15".
// Change this file to change the plan; progress is keyed by topic id.

export type TopicKind = 'R' | 'N'

export interface Topic {
  id: string
  kind: TopicKind
  title: string
  week: number
}

export interface Week {
  number: number
  label: string
  start: string // YYYY-MM-DD
  end: string
  tight?: boolean
  topics: Topic[]
  extras: string[] // non-topic items: Sunday review, spaced review, final doc
}

export interface PrepDay {
  date: string
  title: string
  mock?: boolean
}

export const PLAN = {
  title: 'HLD Mastery Plan',
  goals: [
    'Learn high-level design well enough to still remember it a year from now (priority).',
    'Pass system design interviews.',
  ],
  learningStart: '2026-12-01',
  learningEnd: '2027-01-31',
  prepStart: '2027-02-01',
  prepEnd: '2027-02-15',
  dailyMinutesTarget: 120,
  project: 'A real-time chat and notification system. Add one HLD topic to it at a time.',
}

const t = (week: number, kind: TopicKind, title: string): Topic => ({
  id: title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, ''),
  kind,
  title,
  week,
})

const SUNDAY = 'Sunday: weekly review, Anki cards, short post'

export const WEEKS: Week[] = [
  {
    number: 1, label: 'Week 1', start: '2026-12-01', end: '2026-12-07',
    topics: [
      t(1, 'R', 'Requirements, SLOs and capacity estimates'),
      t(1, 'R', 'Architecture styles and service boundaries'),
      t(1, 'R', 'Load balancer (L4 vs. L7) and API gateway'),
      t(1, 'R', 'REST and WebSockets'),
    ],
    extras: [SUNDAY],
  },
  {
    number: 2, label: 'Week 2', start: '2026-12-08', end: '2026-12-14',
    topics: [
      t(2, 'R', 'SQL vs. NoSQL and schema design'),
      t(2, 'R', 'Indexing'),
      t(2, 'R', 'Replication (leader-follower, multi-leader, leaderless)'),
      t(2, 'R', 'Caching and CDN'),
    ],
    extras: [SUNDAY],
  },
  {
    number: 3, label: 'Week 3', start: '2026-12-15', end: '2026-12-21',
    topics: [
      t(3, 'R', 'Observability (logs, metrics, tracing)'),
      t(3, 'R', 'Load and chaos testing'),
      t(3, 'N', 'gRPC and GraphQL'),
      t(3, 'N', 'API versioning and backward compatibility'),
    ],
    extras: [SUNDAY],
  },
  {
    number: 4, label: 'Week 4', start: '2026-12-22', end: '2026-12-28',
    topics: [
      t(4, 'N', 'Kafka, message queues and async processing'),
      t(4, 'N', 'Idempotency'),
      t(4, 'N', 'Snowflake IDs'),
    ],
    extras: [SUNDAY],
  },
  {
    number: 5, label: 'Week 5', start: '2026-12-29', end: '2027-01-04',
    topics: [
      t(5, 'N', 'Sharding and consistent hashing'),
      t(5, 'N', 'CAP, PACELC, strong vs. eventual consistency'),
    ],
    extras: ['Spaced review: Weeks 1–3'],
  },
  {
    number: 6, label: 'Week 6', start: '2027-01-05', end: '2027-01-11',
    topics: [
      t(6, 'N', 'Saga, 2PC and the outbox pattern'),
      t(6, 'N', 'Raft and leader election'),
    ],
    extras: [SUNDAY],
  },
  {
    number: 7, label: 'Week 7', start: '2027-01-12', end: '2027-01-18',
    topics: [
      t(7, 'N', 'Rate limiting (token bucket, sliding window)'),
      t(7, 'N', 'Retries with backoff and circuit breakers'),
      t(7, 'N', 'Disaster recovery and multi-region'),
      t(7, 'N', 'Bloom filters and HyperLogLog'),
    ],
    extras: [],
  },
  {
    number: 8, label: 'Week 8', start: '2027-01-19', end: '2027-01-25', tight: true,
    topics: [
      t(8, 'N', 'Security and GDPR (OAuth, JWT, encryption, PII)'),
      t(8, 'N', 'Elasticsearch'),
      t(8, 'N', 'Stream processing (Kafka Streams)'),
    ],
    extras: [],
  },
  {
    number: 9, label: 'Week 9', start: '2027-01-26', end: '2027-01-31', tight: true,
    topics: [t(9, 'N', 'Kubernetes, CI/CD, blue-green and canary releases')],
    extras: ['Final design doc: architecture diagram, trade-offs, rough cost'],
  },
]

export const ALL_TOPICS: Topic[] = WEEKS.flatMap((w) => w.topics)

export const PREP_DAYS: PrepDay[] = [
  { date: '2027-02-01', title: 'Interview framework (requirements → estimates → HLD → deep dive → trade-offs), practiced on a URL shortener' },
  { date: '2027-02-02', title: 'Pastebin and rate limiter' },
  { date: '2027-02-03', title: 'WhatsApp' },
  { date: '2027-02-04', title: 'Twitter news feed' },
  { date: '2027-02-05', title: 'Mock #1', mock: true },
  { date: '2027-02-06', title: 'Notification system' },
  { date: '2027-02-07', title: 'Uber (geo-indexing)' },
  { date: '2027-02-08', title: 'YouTube or Netflix' },
  { date: '2027-02-09', title: 'Mock #2', mock: true },
  { date: '2027-02-10', title: 'Distributed key-value store' },
  { date: '2027-02-11', title: 'Payment system' },
  { date: '2027-02-12', title: 'Mock #3', mock: true },
  { date: '2027-02-13', title: "Search autocomplete and Google Drive, plus stories about senior-level decisions you've made at work" },
  { date: '2027-02-14', title: 'Mock #4', mock: true },
  { date: '2027-02-15', title: 'Light Anki review and rest' },
]

export interface RoutineItem {
  id: string
  label: string
  minutes: number
  block: 'morning' | 'micro'
}

export const ROUTINE: RoutineItem[] = [
  { id: 'm-read', block: 'morning', minutes: 10, label: "Read the day's concept (prepped in yesterday's micro slots)" },
  { id: 'm-build', block: 'morning', minutes: 40, label: 'Build it into the chat project' },
  { id: 'm-notes', block: 'morning', minutes: 10, label: 'Notes in your own words: problem, solution, trade-offs, where you used it' },
  { id: 'u-review', block: 'micro', minutes: 10, label: 'Flashcard review' },
  { id: 'u-tomorrow-1', block: 'micro', minutes: 10, label: "Short explainer on tomorrow's topic (1/2)" },
  { id: 'u-tomorrow-2', block: 'micro', minutes: 10, label: "Short explainer on tomorrow's topic (2/2)" },
  { id: 'u-theory', block: 'micro', minutes: 10, label: 'Theory-only reading' },
  { id: 'u-explain', block: 'micro', minutes: 10, label: "Explain today's topic out loud / voice note" },
  { id: 'u-reread', block: 'micro', minutes: 10, label: "Reread yesterday's notes" },
]

export const SUNDAY_ROUTINE: RoutineItem[] = [
  { id: 's-review', block: 'morning', minutes: 30, label: 'Weekly review of all notes from this week' },
  { id: 's-cards', block: 'morning', minutes: 15, label: "New flashcards for this week's topics" },
  { id: 's-post', block: 'morning', minutes: 30, label: 'Short post (LinkedIn or blog) explaining one topic' },
  { id: 'u-review', block: 'micro', minutes: 10, label: 'Flashcard review' },
]

export const PREP_ROUTINE: RoutineItem[] = [
  { id: 'p-design', block: 'morning', minutes: 45, label: 'Timed 45-minute design' },
  { id: 'p-compare', block: 'morning', minutes: 15, label: 'Compare with a reference answer' },
  { id: 'p-ref', block: 'micro', minutes: 20, label: 'Read reference solutions' },
  { id: 'u-review', block: 'micro', minutes: 10, label: 'Flashcard review' },
  { id: 'p-notes', block: 'micro', minutes: 10, label: 'Notes on what you missed' },
]

export const KIND_HELP: Record<TopicKind, string> = {
  R: "Revisit: you've done it at work. ~2.5 h: read the theory, name what you built, one small exercise, notes and cards.",
  N: 'New: build it hands-on in the chat project. AI writes setup and boilerplate, you write the core logic, ask AI why — not just "write it".',
}

export const RESOURCES = [
  { label: 'Designing Data-Intensive Applications (Martin Kleppmann)', note: 'Main theory reference', url: 'https://dataintensive.net/' },
  { label: 'Anki', note: 'Optional — this app has built-in spaced repetition', url: 'https://apps.ankiweb.net/' },
  { label: 'k6', note: 'Load testing', url: 'https://k6.io/' },
  { label: 'Pramp', note: 'Peer mock interviews', url: 'https://www.pramp.com/' },
]
