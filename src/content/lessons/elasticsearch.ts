import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'elasticsearch',
  summary:
    'Elasticsearch is a distributed search engine built on Apache Lucene. It stores documents in an **inverted index** (term → list of documents), splits each index into **primary shards** spread across nodes, and copies them as **replicas** for availability and read throughput. Writes become searchable after a **refresh** (about one second by default), so search is near real time and usually fed from a primary database rather than used as one.',
  example: {
    title: 'Searching chat history',
    body: `Messages are stored in Postgres (source of truth). A change-data-capture stream or a \`message.created\` event feeds an indexer that writes to an Elasticsearch index \`messages-2026-12\`.

\`\`\`
GET messages-*/_search
{ "query": { "bool": {
    "must":   { "match": { "text": "deploy rollback" } },
    "filter": [ { "term": { "conversationId": "c_81" } },
                { "range": { "sentAt": { "gte": "now-30d" } } } ] } } }
\`\`\`

The user sees matching messages ranked by relevance within about a second of sending. If a node dies, replicas on other nodes keep answering.`,
  },
  internals: [
    {
      heading: 'Inverted index and analysis',
      body: `At index time each text field goes through an **analyzer**: a tokenizer splits text into terms, then filters lowercase, remove stop words or stem ("deploying" → "deploy"). For every term, Lucene keeps a **postings list** of document ids (plus positions and frequencies for phrase queries and scoring). A query is analyzed the same way and the engine intersects or unions postings lists, then ranks with **BM25**.

Fields mapped as \`keyword\` are not analyzed and support exact filters, sorting and aggregations through on-disk **doc values** (a column-oriented structure).`,
    },
    {
      heading: 'Segments, refresh and flush',
      body: `Lucene writes immutable **segments**. New documents go to an in-memory buffer and to the **translog** (a write-ahead log on disk).

- **Refresh** (default every 1s on indices that receive searches) writes the buffer into a new segment that is opened for search. This is what makes data visible; it does not guarantee durability by itself.
- **Flush** performs a Lucene commit (fsync segments to disk) and starts a fresh translog. Until then, the translog lets a restarted node replay recent operations.
- **Merging** combines small segments into bigger ones in the background and finally drops deleted documents (deletes and updates only mark old versions as deleted).`,
    },
    {
      heading: 'Shards and replicas',
      body: `An index is split into a fixed number of **primary shards**; each is a full Lucene index. A document goes to shard \`hash(_routing) % number_of_primary_shards\`, where routing defaults to the document id. That is why the primary count cannot change in place (you reindex, split or shrink).

Each primary has zero or more **replicas** on other nodes. Writes go to the primary, which forwards them to in-sync replicas before acknowledging. Searches can be served by any copy.`,
    },
    {
      heading: 'How a search runs',
      body: `A coordinating node sends the query to one copy of every shard (**query phase**); each shard returns its top-N ids and scores. The coordinator merges them, then fetches the actual documents from the shards that own the winners (**fetch phase**). Deep pagination is expensive because every shard must return \`from + size\` hits; use \`search_after\` for deep scrolling.`,
    },
    {
      heading: 'Cluster roles and time-based indices',
      body: `Dedicated **master-eligible** nodes manage cluster state (which shards live where); **data** nodes hold shards; **coordinating** nodes route requests. For logs or messages, time-based indices (one per month, often managed by index lifecycle policies and aliases) make retention a cheap "delete old index" instead of millions of deletes.`,
    },
  ],
  tradeoffs: [
    'Near real time, not real time: a document is not searchable until the next refresh. Lower the interval and you pay in indexing throughput and more segments.',
    'Too many small shards waste heap and cluster-state overhead; too few big shards limit parallelism and make recovery slow. Aim for tens of GB per shard.',
    'Elasticsearch is not a transactional store: no multi-document transactions, and mapping changes often need a reindex. Keep the source of truth elsewhere.',
    'Denormalise for search (copy the sender name into each message doc) and accept the cost of updating many docs when it changes.',
  ],
  diagrams: [
    {
      kind: 'flow',
      nodes: [
        { id: 'pg', label: 'Postgres', sub: 'source of truth', col: 0, row: 1, tone: 'data' },
        { id: 'cdc', label: 'Change stream', sub: 'CDC or events', col: 1, row: 1, tone: 'queue' },
        { id: 'idx', label: 'Indexer', sub: 'bulk API', col: 2, row: 1, tone: 'service' },
        { id: 'p0', label: 'Primary shard 0', sub: 'node A', col: 3, row: 0, tone: 'data' },
        { id: 'p1', label: 'Primary shard 1', sub: 'node B', col: 3, row: 2, tone: 'data' },
        { id: 'r0', label: 'Replica 0', sub: 'node B', col: 4, row: 0, tone: 'infra' },
        { id: 'r1', label: 'Replica 1', sub: 'node A', col: 4, row: 2, tone: 'infra' },
        { id: 'api', label: 'Search API', sub: 'query + fetch phase', col: 2, row: 3, tone: 'client' },
      ],
      edges: [
        { from: 'pg', to: 'cdc' },
        { from: 'cdc', to: 'idx' },
        { from: 'idx', to: 'p0', label: 'hash(id) % 2' },
        { from: 'idx', to: 'p1' },
        { from: 'p0', to: 'r0', label: 'replicate' },
        { from: 'p1', to: 'r1', label: 'replicate' },
        { from: 'api', to: 'p1', dashed: true, label: 'search' },
      ],
      groups: [{ label: 'messages index (2 primaries, 1 replica each)', nodes: ['p0', 'p1', 'r0', 'r1'] }],
      caption: 'Each document lands on one primary by routing hash, and every primary is copied to a different node.',
    },
    {
      kind: 'sequence',
      actors: ['Indexer', 'Memory buffer', 'Translog', 'Segment'],
      steps: [
        { from: 'Indexer', to: 'Memory buffer', label: 'Index doc' },
        { from: 'Indexer', to: 'Translog', label: 'Append op (durable)' },
        { from: 'Memory buffer', to: 'Segment', label: 'Refresh ~1s: now searchable' },
        { from: 'Segment', to: 'Segment', label: 'Flush: Lucene commit, fsync' },
        { from: 'Translog', to: 'Translog', label: 'Start new translog' },
        { from: 'Segment', to: 'Segment', label: 'Merge small segments' },
      ],
      caption: 'Refresh controls visibility, while the translog and flush control durability.',
    },
  ],
  practice: [
    {
      q: 'A user sends a message and immediately searches for it but gets no result. Why?',
      a: 'The document is indexed but not yet refreshed into a searchable segment. Default refresh is about one second. For that one request you can use `refresh=wait_for` on the write, but do not force refresh on every write.',
    },
    {
      q: 'Why can you not just change the number of primary shards on an existing index?',
      a: 'Documents are placed by `hash(routing) % primaries`, so a new count would map existing documents to different shards. You must reindex (or use split/shrink, which need specific multiples).',
    },
    {
      q: 'Estimate shards for 2 TB of messages per year with monthly indices.',
      a: 'About 170 GB per month. At roughly 30–50 GB per shard, use 4 primary shards per monthly index, each with 1 replica, so 8 shards per month.',
    },
    {
      q: 'What is the difference between refresh and flush?',
      a: 'Refresh makes recent writes visible to search by opening a new segment. Flush commits segments to disk and trims the translog, which is about durability and recovery time, not visibility.',
    },
    {
      q: 'Why keep Postgres as the source of truth instead of only Elasticsearch?',
      a: 'Elasticsearch lacks multi-document transactions, may need full reindexing for mapping changes, and is tuned for search, not for strong consistency. Rebuilding the index from the primary store is a normal operation.',
    },
  ],
  exercise:
    'Run a single-node Elasticsearch in Docker. Create a `messages` index with `text` as `text` (standard analyzer) and `conversationId` as `keyword`. Consume `message.created` events and bulk-index them. Build `GET /search?q=&conversation=` using a `bool` query with a `filter`. Measure how long until a new message is searchable, then try `refresh=wait_for`.',
  sources: [
    { source: 'esDocs' },
    { source: 'ddia', at: 'Ch. 3, Storage and Retrieval' },
    { source: 'ddia', at: 'Ch. 6, Partitioning' },
    { source: 'xu1', at: 'Ch. 13, Search autocomplete' },
  ],
}

export default lesson
