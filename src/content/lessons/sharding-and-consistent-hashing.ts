import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'sharding-and-consistent-hashing',
  summary:
    'Sharding splits one dataset across many nodes so each holds and serves only part of it. The hard parts are choosing a **shard key** that spreads load evenly and moving data when nodes join or leave. **Consistent hashing** places nodes and keys on a ring so adding a node moves only about `1/N` of the keys instead of nearly all of them.',
  example: {
    title: 'Sharding chat messages by conversation',
    body: `The messages table outgrows one database. You shard by \`conversation_id\`, so every message of a conversation lives on one shard and "load the last 50 messages" is a single-shard query.

- Key: \`hash(conversation_id)\` → position on a ring of 4 shards, each with 128 virtual nodes.
- Adding a 5th shard takes over about 20% of the ring; only those conversations move.
- A 50,000-member community channel is a **hot key**: one shard takes all its writes. You give it a dedicated shard or split it by \`(conversation_id, day)\`.`,
  },
  internals: [
    {
      heading: 'Choosing a partitioning scheme',
      body: `- **Range partitioning**: contiguous key ranges per shard. Range scans are cheap, but sequential keys (timestamps) pile onto the last shard.
- **Hash partitioning**: \`hash(key)\` decides the shard. Load spreads evenly, but range queries must hit every shard.
- **Compound keys**: hash the first part to pick the shard, keep the rest sorted inside it, e.g. \`(conversation_id, message_id)\`.

The shard key should match your most common query, so that query touches one shard.`,
    },
    {
      heading: 'Why `hash mod N` breaks',
      body: `With \`shard = hash(key) % N\`, changing \`N\` from 4 to 5 changes the result for about 80% of keys. Nearly the whole dataset moves, and caches keyed this way go cold at once. Any scheme must make the moved fraction proportional to the capacity added.`,
    },
    {
      heading: 'The hash ring',
      body: `Hash both nodes and keys into the same space, say \`0..2^32-1\`, drawn as a circle. A key belongs to the first node found walking clockwise from its position. Adding a node only takes keys from its clockwise successor; removing one hands its keys to that successor. On average \`K/N\` keys move.

Lookup is a binary search over the sorted node positions: \`O(log V)\` where \`V\` is the number of points on the ring.`,
    },
    {
      heading: 'Virtual nodes',
      body: `With a few real nodes, random positions leave very uneven arcs. Each physical node is therefore placed at many points (often 100–256) by hashing \`node-id#i\`. Arcs average out, a heavier machine can get more points, and when a node dies its load spreads across many successors instead of doubling one neighbour's load.`,
    },
    {
      heading: 'Alternatives and operations',
      body: `- **Fixed many partitions**: create 1,024 partitions up front and map partitions to nodes; rebalancing moves whole partitions (Kafka, Elasticsearch, Riak style).
- **Rendezvous hashing**: score every node with \`hash(key, node)\` and take the highest; no ring, same minimal-movement property.
- **Routing**: clients, a proxy, or a directory service (often kept in ZooKeeper or etcd) map partition → node.
- **Replication**: in Dynamo-style stores a key is also copied to the next distinct nodes clockwise.`,
    },
  ],
  tradeoffs: [
    'Hash partitioning spreads load but kills range scans across keys; range partitioning keeps scans cheap but invites hot ranges.',
    'Cross-shard queries and transactions become scatter-gather or distributed transactions, so pick a key that keeps common operations on one shard.',
    'Consistent hashing limits movement but does nothing for a single hot key; that needs key splitting or a dedicated shard.',
    'More virtual nodes give smoother balance at the cost of a bigger routing table and more, smaller transfers during rebalance.',
  ],
  diagrams: [
    {
      kind: 'flow',
      nodes: [
        { id: 'api', label: 'Chat API', sub: 'hash(conversation_id)', col: 0, row: 1, tone: 'service' },
        { id: 'router', label: 'Shard router', sub: 'ring: sorted vnode list', col: 1, row: 1, tone: 'infra' },
        { id: 'a', label: 'Shard A', sub: 'vnodes A#0..A#127', col: 2, row: 0, tone: 'data' },
        { id: 'b', label: 'Shard B', sub: 'vnodes B#0..B#127', col: 3, row: 1, tone: 'data' },
        { id: 'c', label: 'Shard C', sub: 'vnodes C#0..C#127', col: 2, row: 2, tone: 'data' },
        { id: 'd', label: 'Shard D (new)', sub: 'takes ~1/4 of the ring', col: 4, row: 0, tone: 'data' },
      ],
      edges: [
        { from: 'api', to: 'router', label: 'key hash' },
        { from: 'router', to: 'a' },
        { from: 'router', to: 'b' },
        { from: 'router', to: 'c' },
        { from: 'a', to: 'd', label: 'some keys move', dashed: true },
        { from: 'b', to: 'd', dashed: true },
      ],
      caption: 'When shard D joins, it takes small slices from its ring neighbours; most keys stay where they were.',
    },
    {
      kind: 'stack',
      layers: [
        { label: 'Key', detail: 'conversation_id = "c-8812"', tone: 'client' },
        { label: 'Hash', detail: 'hash("c-8812") → 1,903,442,117 in 0..2^32-1', tone: 'infra' },
        { label: 'Ring lookup', detail: 'binary search for first vnode position ≥ hash, wrapping at the end', tone: 'service' },
        { label: 'Virtual node', detail: 'B#41 at 1,910,000,000', tone: 'service' },
        { label: 'Physical shard', detail: 'Shard B owns the key; replicas on the next distinct nodes clockwise', tone: 'data' },
      ],
      caption: 'A lookup is pure computation over a sorted list; only the vnode-to-shard map has to be shared.',
    },
  ],
  practice: [
    {
      q: 'You go from 4 to 5 shards with `hash % N`. Roughly what fraction of keys move, and with a consistent-hash ring?',
      a: 'With modulo, a key stays only if `h % 4 == h % 5`, about 20% of keys, so roughly 80% move. With a ring, only the new node\'s share moves: about 1/5, or 20%.',
    },
    {
      q: 'Why use virtual nodes instead of one point per server?',
      a: 'With few points, arc sizes vary wildly, so some servers own far more keys than others. Many points per server average this out, allow weighting by capacity, and spread a failed node\'s load across many survivors.',
    },
    {
      q: 'Should messages be sharded by `user_id` or `conversation_id`? Explain.',
      a: 'By `conversation_id`: the hot read is "messages in this conversation", which then hits one shard. Sharding by user would scatter a group chat across every member\'s shard and duplicate or fan out every write.',
    },
    {
      q: 'One channel gets 30% of all writes. Consistent hashing does not help. What do you do?',
      a: 'Split the hot key, for example `(channel_id, bucket)` with a time or random bucket, and merge on read; or pin it to a dedicated, larger shard. Caching helps reads but not writes.',
    },
    {
      q: '10 TB of messages, 1 TB per node at 70% fill target. How many shards, and why create more logical partitions than that?',
      a: 'About 10 / 0.7 ≈ 15 nodes. Creating, say, 256 logical partitions lets you rebalance by moving whole partitions as you grow, without ever re-hashing keys.',
    },
  ],
  exercise:
    'Write a small consistent-hash ring in your chat backend: `addNode`, `removeNode`, `getNode(key)` with configurable virtual nodes. Load 1 million fake conversation ids, print keys per node for 10 and 200 vnodes, then add a node and count how many keys changed owner.',
  sources: [
    { source: 'ddia', at: 'Ch. 6, Partitioning' },
    { source: 'xu1', at: 'Ch. 5, Consistent hashing' },
    { source: 'karger' },
    { source: 'dynamo', at: 'Section 4.2, Partitioning' },
  ],
}

export default lesson
