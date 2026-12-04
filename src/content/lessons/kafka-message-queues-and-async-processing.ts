import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'kafka-message-queues-and-async-processing',
  summary:
    'A message queue lets a producer hand off work and return immediately, while consumers process it at their own pace. **Kafka** is a distributed, partitioned, replicated append-only log: messages are kept for a retention period, and each consumer group tracks its own offset. Async processing absorbs spikes, decouples services and lets one event feed many consumers.',
  example: {
    title: 'Sending a message without blocking on fan-out',
    body: `When a user sends a message to a 500-member group, the chat API writes it to the database and produces one event to topic \`chat.messages\`, keyed by \`chat_id\`. It replies to the sender in about 20 ms.

Three consumer groups read the same topic independently:
- \`fanout\` pushes the message to online members' WebSocket nodes.
- \`notify\` sends push notifications to offline members.
- \`search-indexer\` updates the search index.

If the push provider slows down, only the \`notify\` group falls behind (its lag grows); chat delivery is unaffected.`,
  },
  internals: [
    {
      heading: 'Topics, partitions, offsets',
      body: `A topic is split into **partitions**; each partition is an ordered, append-only log on disk, and every message gets a sequential **offset**. The producer picks the partition by hashing the key, so all messages for one \`chat_id\` land in one partition and stay **in order**. There is no ordering across partitions.

Kafka is fast because it writes sequentially, relies on the OS page cache, batches messages and sends file data to sockets with zero-copy.`,
    },
    {
      heading: 'Consumer groups',
      body: `Within a group, each partition is assigned to exactly one consumer, so the partition count caps parallelism: 12 partitions means at most 12 active consumers per group. Consumers commit the offset they have processed. On a crash or scale event the group **rebalances** and the new owner resumes from the last committed offset.

**Lag** (latest offset minus committed offset) is the key health metric for any consumer.`,
    },
    {
      heading: 'Replication and durability',
      body: `Each partition has a leader and followers on other brokers. Followers that are caught up form the **in-sync replica set** (ISR). With \`acks=all\`, \`replication.factor=3\` and \`min.insync.replicas=2\`, a write is acknowledged only after two replicas have it, so losing one broker loses no acknowledged data. With \`acks=1\`, a leader crash right after the ack can lose the message.`,
    },
    {
      heading: 'Delivery semantics',
      body: `- **At most once**: commit the offset, then process. A crash loses the message.
- **At least once**: process, then commit. A crash means the message is processed again, so consumers must be idempotent.
- **Exactly once** inside Kafka: idempotent producers (producer id + sequence number per partition) plus transactions that write outputs and offsets atomically. Side effects outside Kafka, such as a push notification, still need idempotency keys.`,
    },
    {
      heading: 'Failures, retries and backpressure',
      body: `A message that always fails (a **poison message**) blocks its partition. Retry a few times with backoff, then move it to a retry topic or a **dead-letter topic** and keep going. Backpressure is natural: consumers pull, so a slow consumer only builds lag instead of overloading itself. Size retention so the slowest consumer can be down for a day without losing data.`,
    },
    {
      heading: 'Kafka vs a classic queue',
      body: `A broker like RabbitMQ or SQS deletes a message once a consumer acknowledges it and can redeliver individual messages, which suits task queues with per-message retries. Kafka keeps the log, so new consumers can **replay** history and many groups can read the same data; ordering is per partition. Choose by whether you need a log of events or a list of tasks.`,
    },
  ],
  tradeoffs: [
    'Async processing improves latency and isolation but makes the system eventually consistent and harder to debug.',
    'More partitions give more parallelism but cost more open files, longer leader elections and slower rebalances; you can add partitions later but that remaps keys.',
    'Per-key ordering needs all of a key on one partition, so one very hot chat can overload a single consumer.',
    'At-least-once with idempotent consumers is the usual default; exactly-once costs throughput and only covers Kafka-to-Kafka work.',
  ],
  diagrams: [
    {
      kind: 'flow',
      nodes: [
        { id: 'api', label: 'Chat API', sub: 'produce, key=chat_id', col: 0, row: 1, tone: 'service' },
        { id: 'p0', label: 'Partition 0', sub: 'offsets 0..n', col: 1, row: 0, tone: 'queue' },
        { id: 'p1', label: 'Partition 1', sub: 'offsets 0..n', col: 1, row: 1, tone: 'queue' },
        { id: 'p2', label: 'Partition 2', sub: 'offsets 0..n', col: 1, row: 2, tone: 'queue' },
        { id: 'fan', label: 'fanout group', sub: '3 consumers', col: 3, row: 0, tone: 'service' },
        { id: 'not', label: 'notify group', sub: 'own offsets', col: 3, row: 2, tone: 'service' },
        { id: 'dlq', label: 'Dead-letter topic', sub: 'poison messages', col: 4, row: 3, tone: 'note' },
      ],
      edges: [
        { from: 'api', to: 'p0' },
        { from: 'api', to: 'p1' },
        { from: 'api', to: 'p2' },
        { from: 'p0', to: 'fan' },
        { from: 'p1', to: 'not' },
        { from: 'not', to: 'dlq', label: 'after retries', dashed: true },
      ],
      groups: [{ label: 'Topic chat.messages', nodes: ['p0', 'p1', 'p2'] }],
      caption: 'Each consumer group reads every partition with its own offsets, so a slow group never slows the others.',
    },
    {
      kind: 'sequence',
      actors: ['Producer', 'Leader', 'Follower', 'Consumer'],
      steps: [
        { from: 'Producer', to: 'Leader', label: 'Produce batch (acks=all)' },
        { from: 'Leader', to: 'Leader', label: 'Append at offset 1042' },
        { from: 'Follower', to: 'Leader', label: 'Fetch from 1042' },
        { from: 'Leader', to: 'Producer', label: 'Ack: ISR has it' },
        { from: 'Consumer', to: 'Leader', label: 'Poll from committed 1040' },
        { from: 'Leader', to: 'Consumer', label: 'Records 1040..1042' },
        { from: 'Consumer', to: 'Consumer', label: 'Process (idempotent)' },
        { from: 'Consumer', to: 'Leader', label: 'Commit offset 1043' },
      ],
      caption: 'The producer is acknowledged only after in-sync replicas have the record, and the consumer commits only after processing.',
    },
  ],
  practice: [
    {
      q: 'You need messages in each chat delivered in order. How do you configure the topic and producer?',
      a: 'Use `chat_id` as the key so each chat maps to one partition, and enable the idempotent producer so retries cannot reorder or duplicate within a partition. Order across different chats does not matter.',
    },
    {
      q: 'Peak is 50k messages/s and one fan-out consumer handles 3k/s. How many partitions?',
      a: 'You need at least 17 consumers, so at least 17 partitions; round up to 24 or 32 for growth and uneven keys, since adding partitions later remaps keys.',
    },
    {
      q: 'Why does at-least-once delivery force the consumer to be idempotent?',
      a: 'If the consumer crashes after processing but before committing, the new owner reprocesses from the last committed offset. Without idempotency the user gets the push notification twice.',
    },
    {
      q: 'What does consumer lag tell you, and what do you do when it grows steadily?',
      a: 'It is how far the group is behind the log. Steady growth means consumers are slower than producers: add consumers (up to the partition count), speed up processing, or find a slow dependency.',
    },
    {
      q: 'When would you pick SQS or RabbitMQ over Kafka?',
      a: 'For a work queue where each task is processed once, with per-message acknowledgement, visibility timeouts and delays, and no need to replay history or feed many independent readers.',
    },
  ],
  exercise:
    'Run a single-node Kafka locally. Make the chat API produce to `chat.messages` keyed by `chat_id`, and build a `notify` consumer that commits after processing. Kill it mid-batch, restart, and count duplicates; then add a dead-letter topic for messages that fail three times.',
  sources: [
    { source: 'kafkaPaper' },
    { source: 'kafkaDocs' },
    { source: 'ddia', at: 'Ch. 11, Stream Processing' },
    { source: 'xu2', at: 'Ch. 4, Distributed message queue' },
  ],
}

export default lesson
