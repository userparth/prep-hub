import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'api-versioning-and-backward-compatibility',
  summary:
    'Once an API has clients you do not control (installed mobile apps, partners, other teams), you cannot change it in lockstep with them. **Backward compatibility** means new servers still serve old clients; **forward compatibility** means old readers tolerate data from newer writers. Versioning is the escape hatch for the rare change that cannot be made compatible.',
  example: {
    title: 'Adding reactions to messages',
    body: `Version 3.2 of the mobile app adds emoji reactions. The message payload gains a field:

\`\`\`
{ "id": "m_91", "text": "hi", "reactions": [{ "emoji": "👍", "count": 3 }] }
\`\`\`

Adding a field is compatible: old apps ignore \`reactions\`. Later the team wants to change \`text\` into a rich \`body\` object. That would break every installed app still reading \`text\`, and 15% of users are on versions older than six months. So the server keeps sending \`text\` as plain text alongside \`body\` until old versions fall below a threshold, and the breaking shape ships only under \`/v2\`.`,
  },
  internals: [
    {
      heading: 'Compatible vs breaking changes',
      body: `Usually safe:
- Add an optional request field or a new response field.
- Add a new endpoint or a new enum value that old clients can treat as "unknown".

Breaking:
- Remove or rename a field, change its type or meaning.
- Make an optional field required, tighten validation.
- Change default behaviour, error codes or pagination order clients rely on.

Clients must follow the **tolerant reader** rule: ignore unknown fields and handle unknown enum values with a fallback.`,
    },
    {
      heading: 'Where the version lives',
      body: `- **URL path**: \`/v1/messages\`. Visible, easy to route and cache, but coarse.
- **Header**: \`Accept: application/vnd.chat.v2+json\` or a custom \`Api-Version\`. Cleaner URLs, harder to test in a browser.
- **Date-based per account**: the account is pinned to the API version from its first call; it upgrades explicitly. Lets the provider ship many small breaking changes.
- **Query param**: \`?v=2\`. Simple, easily lost by caches and proxies.`,
    },
    {
      heading: 'Version translation layers',
      body: `Keeping full copies of old handlers does not scale. A common design runs only the latest business logic and adds a chain of small **version transforms** at the edge: the response is built in the newest shape, then each transform walks it back one version until it matches the version the client is pinned to. Each breaking change ships as one transform plus a changelog entry.`,
    },
    {
      heading: 'Evolving stored and streamed data',
      body: `The same rules apply to events in Kafka and rows in a database, where old and new code run side by side during a rolling deploy. With Avro or Protobuf schemas, add fields with defaults, never reuse field numbers, and check compatibility in a schema registry before deploy. Change a field in phases: **expand** (write both old and new), **migrate** readers, then **contract** (stop writing the old one).`,
    },
    {
      heading: 'Deprecation and sunset',
      body: `Measure usage per version and per client build. Announce deprecation with a date, send \`Deprecation\` and \`Sunset\` response headers, and contact the heaviest callers. For mobile, set a minimum supported app version; below it the app shows a forced upgrade screen instead of failing in strange ways.`,
    },
  ],
  tradeoffs: [
    'URL versions are explicit and easy to route but encourage big-bang rewrites; header or date versions allow fine-grained change but are harder to see and debug.',
    'Supporting many versions keeps clients happy but multiplies test and maintenance cost.',
    'Additive-only evolution avoids versions but leaves dead fields and awkward names forever.',
    'Forced app upgrades unblock the backend but annoy users and can lose some of them.',
  ],
  diagrams: [
    {
      kind: 'flow',
      nodes: [
        { id: 'old', label: 'App 2.x', sub: 'pinned to 2024-01-10', col: 0, row: 0, tone: 'client' },
        { id: 'new', label: 'App 3.x', sub: 'pinned to 2025-06-01', col: 0, row: 2, tone: 'client' },
        { id: 'gw', label: 'API gateway', sub: 'reads version', col: 1, row: 1, tone: 'infra' },
        { id: 'tr', label: 'Version transforms', sub: 'newest → older shapes', col: 2, row: 1, tone: 'note' },
        { id: 'svc', label: 'Chat service', sub: 'latest logic only', col: 3, row: 1, tone: 'service' },
      ],
      edges: [
        { from: 'old', to: 'gw' },
        { from: 'new', to: 'gw' },
        { from: 'gw', to: 'tr' },
        { from: 'tr', to: 'svc', both: true },
      ],
      caption: 'One current implementation serves every client; small transforms at the edge downgrade responses for older pinned versions.',
    },
    {
      kind: 'sequence',
      actors: ['Old app', 'New app', 'Server', 'DB'],
      steps: [
        { from: 'Server', to: 'DB', label: 'Expand: add column body' },
        { from: 'Server', to: 'DB', label: 'Write text and body' },
        { from: 'New app', to: 'Server', label: 'Read body' },
        { from: 'Old app', to: 'Server', label: 'Read text (still works)' },
        { from: 'Server', to: 'Server', label: 'Old app share < 1%' },
        { from: 'Server', to: 'Old app', label: 'Sunset header, force upgrade' },
        { from: 'Server', to: 'DB', label: 'Contract: stop writing text' },
      ],
      caption: 'Expand and contract keeps both readers working until the old one is gone.',
    },
  ],
  practice: [
    {
      q: 'Is adding a new value to a `status` enum in a response backward compatible?',
      a: 'Only if clients treat unknown values safely. Strictly generated clients may throw on an unknown enum, so document the rule up front and make clients map unknown values to a default.',
    },
    {
      q: 'Why are mobile clients harder than web clients for API evolution?',
      a: 'Web clients reload the latest code, but installed apps stay on old builds for months. The server must keep supporting several app versions at once and cannot force a coordinated change.',
    },
    {
      q: 'How do you rename a field in a Kafka event without breaking consumers?',
      a: 'Add the new field and write both, move consumers to the new field, and only then stop writing the old one. A schema registry with a compatibility check blocks deploys that skip a step.',
    },
    {
      q: 'What is the benefit of pinning each account to a dated API version?',
      a: 'Existing integrations never break by surprise, and the provider can ship breaking changes as new dated versions. Old shapes are produced by small transforms instead of parallel codebases.',
    },
  ],
  exercise:
    'Add a `Chat-Api-Version` header to your chat API. Implement the current response shape plus one transform that converts it to an older shape (for example, flattening `body` back to `text`). Write a test that replays saved responses for each version and fails when a change breaks an old client.',
  sources: [
    { source: 'stripeVersioning' },
    { source: 'ddia', at: 'Ch. 4, Encoding and Evolution' },
    { source: 'buildingMs' },
    { source: 'rfc9110' },
    { source: 'rfc8594' },
    { source: 'rfc9745' },
  ],
}

export default lesson
