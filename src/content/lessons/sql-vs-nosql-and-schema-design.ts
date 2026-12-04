import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'sql-vs-nosql-and-schema-design',
  summary:
    '**Relational (SQL)** databases store normalised tables, enforce schemas and constraints, and give multi-row transactions and flexible joins. **NoSQL** is a family: key-value, document, wide-column and graph stores, which usually trade joins and cross-row transactions for simple horizontal scaling or a data model that fits one access pattern. The right schema starts from the queries you must serve, not from the entities you can draw.',
  example: {
    title: 'Storing chat messages two ways',
    body: `**Relational (Postgres):**

\`\`\`
messages(conversation_id bigint, message_id bigint, sender_id bigint,
         body text, created_at timestamptz,
         PRIMARY KEY (conversation_id, message_id))
\`\`\`

The composite key keeps a conversation's messages together and sorted, so "latest 50" is one index range scan.

**Wide-column (Cassandra-style):** partition key \`conversation_id\`, clustering key \`message_id DESC\`. Same idea, but the store shards by partition key across many nodes automatically. A very busy group chat becomes a hot, ever-growing partition, so you add a time bucket: partition key \`(conversation_id, month)\`.

Users, memberships and billing stay in Postgres where constraints and transactions matter.`,
  },
  internals: [
    {
      heading: 'The relational model',
      body: `Data lives in tables with declared types, primary keys, foreign keys and unique constraints. **Normalisation** stores each fact once, so updates cannot leave copies disagreeing. Queries are declarative (SQL) and a planner picks indexes and join orders. ACID transactions make multi-row changes atomic, such as "add member and bump member_count".`,
    },
    {
      heading: 'The NoSQL families',
      body: `- **Key-value** (Redis, DynamoDB at its simplest): get/put by key; fastest, no queries by other fields without extra indexes.
- **Document** (MongoDB): JSON-like documents with nested arrays; good locality when you always load the whole aggregate.
- **Wide-column** (Cassandra, HBase, Bigtable): rows grouped by partition key and sorted by clustering key; built for huge write volumes and range reads within a partition.
- **Graph** (Neo4j): nodes and edges; good for many-to-many traversals such as "friends of friends".`,
    },
    {
      heading: 'Schema-on-write vs schema-on-read',
      body: `A relational schema is enforced when data is written; bad rows are rejected, and changes go through migrations. Document stores are often "schemaless", which really means **schema-on-read**: the application interprets whatever is stored, so old and new shapes must both be handled in code. Either way, plan for evolution: add fields as optional, never reuse a field name with a new meaning.`,
    },
    {
      heading: 'Query-first design and denormalisation',
      body: `List the access patterns with their rates first: "latest 50 messages in a conversation" (very hot), "conversations for user ordered by last activity" (hot), "search messages" (rare, send to a search index). Then design keys so each hot query reads one partition in key order. In stores without joins you **denormalise**: copy the sender name or last-message preview into the row that needs it, and accept the work of keeping copies in sync.`,
    },
    {
      heading: 'Choosing in practice',
      body: `Default to a relational database: it handles a lot more scale than people expect (tens of thousands of simple writes/s on a well-tuned primary, more with partitioning). Reach for NoSQL when a specific need is clear: write volume beyond one primary, a single access pattern at very large scale, data that is naturally a document or a graph, or a need for multi-region writes. Many systems use both, each for the data it fits.`,
    },
  ],
  tradeoffs: [
    'Normalised schemas keep data consistent and flexible to query, but hot reads may need joins; denormalised schemas read fast but must update every copy.',
    'Wide-column and key-value stores scale writes horizontally, but you lose ad-hoc queries; a new access pattern may need a new table.',
    'Schemaless storage speeds early iteration but moves validation and versioning into application code.',
    'Cross-partition transactions are expensive or missing in most NoSQL stores, so invariants that span keys need careful design.',
  ],
  diagrams: [
    {
      kind: 'flow',
      nodes: [
        { id: 'q', label: 'Access patterns', sub: 'queries + rates first', col: 0, row: 1, tone: 'note' },
        { id: 'rel', label: 'Relational', sub: 'users, members, billing', col: 1, row: 0, tone: 'data' },
        { id: 'wc', label: 'Wide-column', sub: 'messages by conversation', col: 1, row: 2, tone: 'data' },
        { id: 'k1', label: 'PK (conv, msg_id)', sub: 'one range scan', col: 2, row: 0, tone: 'infra' },
        { id: 'k2', label: 'PK (conv, month)', sub: 'clustered msg_id DESC', col: 2, row: 2, tone: 'infra' },
        { id: 'se', label: 'Search index', sub: 'rare full-text queries', col: 3, row: 1, tone: 'service' },
      ],
      edges: [
        { from: 'q', to: 'rel', label: 'constraints' },
        { from: 'q', to: 'wc', label: 'write volume' },
        { from: 'rel', to: 'k1' },
        { from: 'wc', to: 'k2' },
        { from: 'k1', to: 'se', label: 'CDC', dashed: true },
        { from: 'k2', to: 'se', label: 'CDC', dashed: true },
      ],
      caption: 'Start from the queries; each store gets the data whose access pattern it serves best, and search is fed asynchronously.',
    },
  ],
  practice: [
    {
      q: 'Why is a primary key of (conversation_id, message_id) better than a single auto-increment id for chat history?',
      a: 'The composite key stores each conversation\'s messages together in id order, so loading the latest page is one contiguous range read. A global id scatters a conversation across the table and needs a secondary index.',
    },
    {
      q: 'A group chat with 50k members produces 2M messages a month. What goes wrong with partition key = conversation_id in a wide-column store, and how do you fix it?',
      a: 'The partition grows without bound and every write hits the same node, making it hot and slow to compact or repair. Add a time bucket to the partition key, such as (conversation_id, month), and read the newest bucket first.',
    },
    {
      q: 'What does "schemaless" really mean for application code?',
      a: 'The schema is implicit and enforced on read: code must handle every shape ever written, so you need versioned fields, defaults and sometimes backfills instead of database migrations.',
    },
    {
      q: 'When is denormalising a sender display name into every message row a bad idea?',
      a: 'When names change often or must be correct everywhere immediately: a rename means rewriting many rows. It is usually better to store the sender id and resolve names from a cached user lookup.',
    },
    {
      q: 'Give two signals that you have outgrown a single relational primary for messages.',
      a: 'Sustained write rate or WAL volume near the primary\'s limits even after tuning, and table or index size too large to keep the hot set in memory or to vacuum and back up in time.',
    },
  ],
  exercise:
    'Write the access-pattern table for your chat app (query, rate, latency target). Create the `messages` table in Postgres with PRIMARY KEY (conversation_id, message_id), load 10M synthetic rows, and confirm with `EXPLAIN ANALYZE` that "latest 50 in a conversation" is an index range scan. Then model the same table for Cassandra or ScyllaDB with a monthly bucket and compare.',
  sources: [
    { source: 'ddia', at: 'Ch. 2, Data Models and Query Languages; Ch. 4, Encoding and Evolution' },
    { source: 'xu1', at: 'Ch. 12, Chat system (storage section)' },
    { source: 'dynamo' },
    { source: 'useTheIndex' },
  ],
}

export default lesson
