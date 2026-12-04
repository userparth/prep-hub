import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'indexing',
  summary:
    'An index is an extra data structure that lets the database find rows without scanning the whole table. Most relational indexes are **B-trees**, which keep keys sorted so equality and range lookups take a few page reads; log-structured stores use **LSM-trees**, which favour writes. Every index speeds some reads and slows every write, so you add indexes for real query patterns and check them with the query plan.',
  example: {
    title: 'Listing a user\'s conversations',
    body: `Query: the 20 most recently active conversations for user 7.

\`\`\`
SELECT conversation_id, last_message_at
FROM memberships
WHERE user_id = 7
ORDER BY last_message_at DESC
LIMIT 20;
\`\`\`

Without an index on 50M membership rows this is a full scan plus a sort. With \`CREATE INDEX ON memberships (user_id, last_message_at DESC) INCLUDE (conversation_id)\` the database seeks to user 7, reads 20 entries in order and stops, never touching the table (an **index-only scan**). Latency drops from seconds to well under a millisecond of index work.`,
  },
  internals: [
    {
      heading: 'B-trees',
      body: `A B-tree is a balanced tree of fixed-size pages (often 8 KB or 16 KB). Each inner page holds many sorted keys and child pointers, so the fan-out is in the hundreds and a billion keys need only 3–4 levels. A lookup walks root → leaf; leaves are linked, so a range scan reads consecutive leaves. Writes update pages in place, with a write-ahead log for crash safety, and pages split when full.`,
    },
    {
      heading: 'LSM-trees',
      body: `A log-structured merge tree buffers writes in an in-memory sorted table (memtable) and flushes it to immutable sorted files (SSTables). Background **compaction** merges files and drops overwritten values. Writes are sequential and fast; reads may check several files, so each file carries a **Bloom filter** to skip files that cannot contain the key. Cassandra, RocksDB and many time-series stores use this design.`,
    },
    {
      heading: 'Composite indexes and column order',
      body: `An index on \`(a, b, c)\` is sorted by a, then b within a, then c. It serves filters on \`a\`, on \`a AND b\`, and on \`a\` with a range or sort on \`b\`. It does not help a filter on \`b\` alone. Rule of thumb: equality columns first, then the range or ORDER BY column. Put a highly selective equality column first only if it does not break that order.`,
    },
    {
      heading: 'Covering, partial and secondary indexes',
      body: `- **Covering index**: contains every column the query needs (via extra key columns or \`INCLUDE\`), so the table is never read.
- **Partial index**: indexes only rows matching a condition, such as \`WHERE unread = true\`; small and cheap to maintain.
- **Secondary index in a sharded store**: either local to each shard (writes stay local, queries fan out to all shards) or global and partitioned by the indexed value (reads hit one place, writes update another node, usually asynchronously).`,
    },
    {
      heading: 'Reading the plan',
      body: `Use \`EXPLAIN ANALYZE\` to see what actually happens. Look for sequential scans on large tables, sorts that could come from an index, estimated rows far from actual rows (stale statistics), and "rows removed by filter" that a better index would avoid. Functions on a column (\`WHERE lower(email) = ...\`) defeat a plain index; index the expression instead.`,
    },
  ],
  tradeoffs: [
    'Each index adds write cost and storage: an insert must update every index on the table.',
    'B-trees give predictable reads and in-place updates; LSM-trees give higher write throughput at the cost of compaction work and read amplification.',
    'Covering indexes make hot queries very fast but are larger and duplicate data.',
    'Global secondary indexes in sharded stores make reads cheap but are usually updated asynchronously, so they can lag the base data.',
  ],
  diagrams: [
    {
      kind: 'flow',
      nodes: [
        { id: 'root', label: 'Root page', sub: 'keys 1..10^9', col: 0, row: 1, tone: 'infra' },
        { id: 'i1', label: 'Inner page', sub: 'user_id 1–5000', col: 1, row: 0, tone: 'infra' },
        { id: 'i2', label: 'Inner page', sub: 'user_id 5001–9999', col: 1, row: 2, tone: 'infra' },
        { id: 'l1', label: 'Leaf: user 7', sub: 'sorted by last_msg DESC', col: 2, row: 0, tone: 'data' },
        { id: 'l2', label: 'Next leaf', sub: 'linked for range scans', col: 3, row: 0, tone: 'data' },
        { id: 't', label: 'Table heap', sub: 'skipped if covering', col: 3, row: 2, tone: 'note' },
      ],
      edges: [
        { from: 'root', to: 'i1', label: '7 ≤ 5000' },
        { from: 'root', to: 'i2', dashed: true },
        { from: 'i1', to: 'l1' },
        { from: 'l1', to: 'l2', label: 'range' },
        { from: 'l1', to: 't', label: 'row pointer', dashed: true },
      ],
      caption: 'A lookup touches one page per level, then walks linked leaves; a covering index never visits the table.',
    },
    {
      kind: 'sequence',
      actors: ['Writer', 'Memtable', 'SSTables', 'Reader'],
      steps: [
        { from: 'Writer', to: 'Memtable', label: 'put key (WAL first)' },
        { from: 'Memtable', to: 'SSTables', label: 'flush when full (sorted)' },
        { from: 'SSTables', to: 'SSTables', label: 'compact: merge, drop old' },
        { from: 'Reader', to: 'Memtable', label: 'get key: newest first' },
        { from: 'Reader', to: 'SSTables', label: 'Bloom filter, then file' },
      ],
      caption: 'LSM writes are sequential appends; reads pay by checking several levels, which Bloom filters keep cheap.',
    },
  ],
  practice: [
    {
      q: 'You have an index on (conversation_id, created_at). Does it help WHERE created_at > now() - interval \'1 day\'? Why?',
      a: 'Not efficiently: the index is ordered by conversation_id first, so recent rows are scattered across the whole index. You need an index leading with created_at for that query.',
    },
    {
      q: 'How many levels does a B-tree need for 1 billion keys with a fan-out of 500?',
      a: '500^3 = 125M and 500^4 = 62.5B, so 4 levels. With the top levels cached in memory, a lookup costs about one disk read.',
    },
    {
      q: 'Why do LSM-trees write faster than B-trees, and what do they pay for it?',
      a: 'They turn random writes into sequential appends and batch sorting in memory. They pay with compaction (extra background I/O, write amplification) and reads that may consult several files.',
    },
    {
      q: 'Your unread-count query filters WHERE user_id = ? AND read = false, and 99% of rows are read. What index would you add?',
      a: 'A partial index on (user_id) WHERE read = false. It contains only the 1% of unread rows, so it is small, stays in memory and is cheap to maintain.',
    },
    {
      q: 'What is the difference between a local and a global secondary index in a sharded database?',
      a: 'A local index lives with each shard\'s data, so writes are local but a query by the indexed value must ask every shard. A global index is partitioned by the indexed value, so a query hits one shard, but writes must update a different node and the index may lag.',
    },
  ],
  exercise:
    'In your chat Postgres, load 5M membership rows and run the "latest 20 conversations for a user" query with `EXPLAIN (ANALYZE, BUFFERS)` before and after adding `(user_id, last_message_at DESC) INCLUDE (conversation_id)`. Record latency and buffers read, then measure how insert throughput changes with 0, 1 and 3 indexes on the table.',
  sources: [
    { source: 'ddia', at: 'Ch. 3, Storage and Retrieval; Ch. 6, Partitioning (secondary indexes)' },
    { source: 'useTheIndex' },
    { source: 'pgIndexes', at: 'Partial indexes; index-only scans and covering indexes' },
    { source: 'bloom' },
  ],
}

export default lesson
