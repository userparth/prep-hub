import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'stream-processing-kafka-streams',
  summary:
    'Stream processing computes results continuously over unbounded event streams instead of in nightly batches. **Kafka Streams** is a Java library (not a cluster) that reads Kafka topics, transforms, joins and aggregates them, and keeps local **state stores** backed by Kafka changelog topics. It models data as **KStream** (each record is an event) and **KTable** (each record is the latest value for a key), supports event-time **windows**, and can give **exactly-once** results for read-process-write pipelines within Kafka.',
  example: {
    title: 'Unread counts and spam detection for chat',
    body: `Topic \`messages\` is keyed by \`conversationId\`. A Kafka Streams app runs three instances:

- Counts messages per sender in 1-minute **tumbling windows**; senders over 30 per minute go to topic \`spam-suspects\`.
- Joins the \`messages\` KStream with a \`user-settings\` KTable (keyed by user) to decide whether each recipient wants a push, then writes to \`notifications\`.
- Maintains unread counts per user in a state store that the API reads through interactive queries.

If one instance dies, its partitions and state move to the others, which rebuild state from changelog topics.`,
  },
  internals: [
    {
      heading: 'KStream, KTable and the stream-table duality',
      body: `A **KStream** is an append-only sequence of events: two records with the same key are two separate facts ("Alice sent a message", "Alice sent another"). A **KTable** is a changelog view: a new record for a key replaces the old one, and a \`null\` value deletes it. A **GlobalKTable** is fully replicated to every instance, which is handy for small reference data.

The two are views of the same idea: aggregating a stream produces a table, and the changes to a table form a stream.`,
    },
    {
      heading: 'Topology, partitions and tasks',
      body: `Your code builds a **topology** of processors (\`filter\`, \`mapValues\`, \`groupByKey\`, \`aggregate\`, \`join\`). The library splits it into **tasks**, one per input partition, and spreads tasks over threads and instances with the same consumer-group protocol Kafka consumers use. Parallelism is capped by the partition count.

Operations that change the key (\`selectKey\`, \`groupBy\` on a new field) force a **repartition**: records are written to an internal topic keyed by the new key so all records for a key reach the same task. Joins require **co-partitioning**: both inputs keyed the same way with the same number of partitions.`,
    },
    {
      heading: 'State stores and fault tolerance',
      body: `Aggregations and joins keep state in a local **state store** (RocksDB by default, or in-memory). Every update is also written to a compacted **changelog topic** in Kafka. When a task moves to another instance, that instance replays the changelog to rebuild the store; **standby replicas** keep warm copies to make failover fast. **Interactive queries** let your service read the local store directly, and route to the right instance for keys it does not own.`,
    },
    {
      heading: 'Windows and time',
      body: `Windowing uses **event time** (the timestamp in the record) by default, so results reflect when things happened, not when they arrived.

- **Tumbling**: fixed, non-overlapping (every minute).
- **Hopping**: fixed size, overlapping (5-minute window every 1 minute).
- **Sliding**: defined by a maximum time difference between records, used for joins and some aggregations.
- **Session**: per key, closed after a gap of inactivity (a chat burst ends after 5 idle minutes).

Late records are accepted until the window's **grace period** ends; after that they are dropped. \`suppress\` can hold back updates until a window closes, so downstream sees one final result.`,
    },
    {
      heading: 'Exactly-once processing',
      body: `With \`processing.guarantee=exactly_once_v2\`, each task uses Kafka **transactions**: the output records, the state-store changelog writes and the input offset commit are all committed atomically. If the task crashes mid-way, the transaction aborts and consumers reading with \`read_committed\` never see the partial output. This covers Kafka-to-Kafka pipelines only; side effects to external systems (sending a push, calling an API) still need idempotency on that side.`,
    },
  ],
  tradeoffs: [
    'A library rather than a cluster: easy to deploy as a normal service, but you are tied to Kafka for input, output and state.',
    'Exactly-once adds transaction overhead and latency (commits every 100 ms by default under EOS); at-least-once is cheaper if the consumer is idempotent.',
    'Large state means long restores after a rebalance; standby replicas cut that time but double the disk use.',
    'Longer grace periods catch more late events but delay final results and keep more window state.',
  ],
  diagrams: [
    {
      kind: 'flow',
      nodes: [
        { id: 'msg', label: 'messages', sub: 'KStream, key=convId', col: 0, row: 1, tone: 'queue' },
        { id: 'set', label: 'user-settings', sub: 'KTable, key=userId', col: 0, row: 3, tone: 'queue' },
        { id: 'rk', label: 'Re-key by recipient', sub: 'repartition topic', col: 1, row: 2, tone: 'service' },
        { id: 'join', label: 'Join', sub: 'stream-table', col: 2, row: 3, tone: 'service' },
        { id: 'win', label: 'Count per sender', sub: '1-min tumbling window', col: 2, row: 0, tone: 'service' },
        { id: 'store', label: 'State store', sub: 'RocksDB + changelog', col: 3, row: 1, tone: 'data' },
        { id: 'spam', label: 'spam-suspects', sub: 'topic', col: 4, row: 0, tone: 'queue' },
        { id: 'notif', label: 'notifications', sub: 'topic', col: 4, row: 3, tone: 'queue' },
      ],
      edges: [
        { from: 'msg', to: 'win' },
        { from: 'msg', to: 'rk' },
        { from: 'rk', to: 'join' },
        { from: 'set', to: 'join' },
        { from: 'win', to: 'store', dashed: true },
        { from: 'win', to: 'spam', label: '> 30/min' },
        { from: 'join', to: 'notif', label: 'wants push' },
      ],
      caption: 'Joining needs both sides keyed by the same id, which is why the stream is re-keyed by recipient first.',
    },
    {
      kind: 'sequence',
      actors: ['Input topic', 'Stream task', 'Changelog', 'Output topic'],
      steps: [
        { from: 'Stream task', to: 'Stream task', label: 'Begin transaction' },
        { from: 'Input topic', to: 'Stream task', label: 'Poll records' },
        { from: 'Stream task', to: 'Changelog', label: 'Write state updates' },
        { from: 'Stream task', to: 'Output topic', label: 'Write results' },
        { from: 'Stream task', to: 'Input topic', label: 'Add offsets to transaction' },
        { from: 'Stream task', to: 'Stream task', label: 'Commit: all or nothing' },
      ],
      caption: 'State, output and input offsets commit together, so a crash never leaves half a result visible.',
    },
  ],
  practice: [
    {
      q: 'Explain the difference between a KStream and a KTable with a chat example.',
      a: 'A stream of `message.sent` events is a KStream: every record counts. A table of each user\'s current notification setting is a KTable: a new record for a user replaces the old one.',
    },
    {
      q: 'Your app has 3 instances but the input topic has 2 partitions. What happens?',
      a: 'There are only 2 tasks for that sub-topology, so one instance sits idle for it (it can still host standby replicas). To scale processing you need more partitions.',
    },
    {
      q: 'Why does exactly-once in Kafka Streams not prevent duplicate push notifications?',
      a: 'The guarantee covers records, state and offsets inside Kafka. Calling a push provider is an external side effect that may run again after a retry, so it needs an idempotency key or dedup on that path.',
    },
    {
      q: 'Which window would you use to detect "conversation bursts", and why?',
      a: 'A session window per conversation with an inactivity gap such as 5 minutes, because bursts have no fixed length and end when people stop talking.',
    },
    {
      q: 'An instance holding a 20 GB state store crashes. How long until processing resumes, and how do you shorten it?',
      a: 'Its tasks move elsewhere and must replay the changelog, which can take minutes for 20 GB. Configure standby replicas so another instance already has a nearly current copy and can take over almost immediately.',
    },
  ],
  exercise:
    'Write a small Kafka Streams (or a similar library such as a Node consumer with a local store) app that reads `messages` and keeps unread counts per user in a state store, resetting on a `conversation.read` event. Expose the counts over HTTP with interactive queries. Kill the instance and verify the counts survive by rebuilding from the changelog topic.',
  sources: [
    { source: 'kafkaStreamsDocs' },
    { source: 'ddia', at: 'Ch. 11, Stream Processing' },
    { source: 'streamingSys', at: 'Ch. 2, The What, Where, When, and How of Data Processing' },
    { source: 'streamingSys', at: 'Ch. 5, Exactly-Once and Side Effects' },
  ],
}

export default lesson
