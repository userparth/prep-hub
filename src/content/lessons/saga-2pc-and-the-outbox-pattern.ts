import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'saga-2pc-and-the-outbox-pattern',
  summary:
    'When one business action touches several services or databases, you need a way to make it all-or-nothing. **Two-phase commit (2PC)** gives true atomicity but blocks if the coordinator fails at the wrong moment. A **saga** splits the action into local transactions with **compensating** steps, trading isolation for availability. The **transactional outbox** makes "update my database and publish an event" atomic, which sagas and event-driven systems depend on.',
  example: {
    title: 'Saving a message and notifying offline members',
    body: `The chat service inserts a message, then must tell the notification service to push it to offline members.

The naive version writes to Postgres, then publishes to Kafka. If the process dies between the two, the message exists but nobody is notified; if you publish first and the insert fails, people get a push for a message that does not exist.

With an outbox, the same Postgres transaction inserts into \`messages\` and into \`outbox(id, topic, payload)\`. A relay reads new outbox rows and publishes them, marking them sent. The notification consumer dedupes by event id, because the relay may publish a row twice.`,
  },
  internals: [
    {
      heading: '2PC: prepare, then commit',
      body: `A coordinator runs one transaction across several participants.

- **Phase 1 (voting)**: the coordinator sends \`prepare\`. Each participant writes everything it needs to durable storage, holds its locks, and votes yes or no. A yes vote is a promise: "I can commit no matter what, if told to."
- **Phase 2 (decision)**: if all voted yes, the coordinator durably logs **commit** and tells everyone; any no or timeout means **abort**.

The decision record in the coordinator's log is the single point of truth.`,
    },
    {
      heading: 'Why 2PC blocks',
      body: `A participant that voted yes has given up the right to decide on its own. If the coordinator crashes after collecting votes but before sending the decision, that participant is **in doubt**: it cannot commit (others may have aborted) or abort (the coordinator may have logged commit). It keeps its locks until the coordinator recovers, which can stall every other transaction touching those rows.

2PC also needs every participant to support it (XA, database-native prepared transactions), which message brokers and third-party APIs usually do not.`,
    },
    {
      heading: 'Sagas and compensation',
      body: `A saga is a sequence of local transactions \`T1..Tn\`, each committed on its own. If \`Tk\` fails, you run compensations \`Ck-1..C1\` that semantically undo earlier steps (refund, release, mark cancelled), not a database rollback.

- **Choreography**: each service reacts to the previous one's event. Few moving parts, but the flow is hard to see.
- **Orchestration**: one orchestrator tells each service what to do and tracks state. Easier to reason about and monitor.

Steps after the **pivot** (the point of no return) must be retryable until they succeed rather than compensated.`,
    },
    {
      heading: 'The missing I: isolation anomalies',
      body: `Other transactions can see a saga's intermediate state, e.g. a reserved seat that is later released. Countermeasures from the saga literature:

- **Semantic locks**: a \`PENDING\` status that other requests respect.
- **Commutative updates** that can be applied in any order.
- **Reread values** before acting and abort if changed.
- Order steps so the ones likely to fail run first.`,
    },
    {
      heading: 'Outbox relay: polling or log tailing',
      body: `The relay can **poll** the outbox table (\`SELECT ... WHERE sent_at IS NULL ORDER BY id LIMIT 100\`) or tail the database's write-ahead log with change data capture (Debezium style). Either way delivery is **at least once**: a crash after publish but before marking sent republishes the row. Consumers must be idempotent, typically with a processed-event-id table updated in the same transaction as their own effect (an "inbox").`,
    },
  ],
  tradeoffs: [
    '2PC gives atomicity and isolation across participants, but holds locks across network round trips and blocks on coordinator failure.',
    'Sagas stay available and work across any service or API, but you must write and test compensations and live with visible intermediate states.',
    'Choreography avoids a central component but scatters the workflow; orchestration centralises logic but adds a service to run and scale.',
    'The outbox removes the dual-write bug at the cost of an extra table, a relay process and duplicate deliveries that consumers must absorb.',
  ],
  diagrams: [
    {
      kind: 'sequence',
      actors: ['Coordinator', 'Messages DB', 'Billing DB'],
      steps: [
        { from: 'Coordinator', to: 'Messages DB', label: 'prepare' },
        { from: 'Coordinator', to: 'Billing DB', label: 'prepare' },
        { from: 'Messages DB', to: 'Coordinator', label: 'vote yes (locks held)', dashed: true },
        { from: 'Billing DB', to: 'Coordinator', label: 'vote yes (locks held)', dashed: true },
        { from: 'Coordinator', to: 'Coordinator', label: 'log COMMIT durably' },
        { from: 'Coordinator', to: 'Messages DB', label: 'commit' },
        { from: 'Coordinator', to: 'Billing DB', label: 'commit (lost: crash)', dashed: true },
        { from: 'Billing DB', to: 'Billing DB', label: 'in doubt: wait, keep locks' },
      ],
      caption: 'After voting yes, a participant cannot decide alone; if the decision is lost it blocks until the coordinator returns.',
    },
    {
      kind: 'flow',
      nodes: [
        { id: 'api', label: 'Chat service', sub: 'one local transaction', col: 0, row: 1, tone: 'service' },
        { id: 'msg', label: 'messages table', sub: 'INSERT message', col: 1, row: 0, tone: 'data' },
        { id: 'out', label: 'outbox table', sub: 'INSERT event', col: 1, row: 2, tone: 'data' },
        { id: 'relay', label: 'Outbox relay', sub: 'poll or CDC', col: 2, row: 2, tone: 'infra' },
        { id: 'k', label: 'Kafka topic', sub: 'message.created', col: 3, row: 1, tone: 'queue' },
        { id: 'n', label: 'Notification svc', sub: 'dedupe by event id', col: 4, row: 1, tone: 'service' },
      ],
      edges: [
        { from: 'api', to: 'msg' },
        { from: 'api', to: 'out' },
        { from: 'relay', to: 'out', label: 'read unsent' },
        { from: 'relay', to: 'k', label: 'publish' },
        { from: 'k', to: 'n', label: 'at least once' },
      ],
      groups: [{ label: 'Same database, same commit', nodes: ['msg', 'out'] }],
      caption: 'The message and its event commit together; publishing happens later and may repeat, so the consumer dedupes.',
    },
  ],
  practice: [
    {
      q: 'Exactly when is a 2PC participant blocked, and why can it not just time out and abort?',
      a: 'After it votes yes and before it learns the decision. The coordinator may already have logged commit and told others, so aborting alone could break atomicity; it must wait or ask the coordinator.',
    },
    {
      q: 'Why not publish to Kafka inside the database transaction?',
      a: 'Kafka is not a participant in that transaction. The publish may succeed while the commit fails, or the commit succeed while the process dies before publishing; both leave the systems disagreeing.',
    },
    {
      q: 'Design compensations for: create group chat → charge premium seats → send invites.',
      a: 'Charging is the pivot candidate. If charging fails, compensate by deleting or archiving the group. Sending invites comes after the pivot, so it is retried until it succeeds rather than undoing the charge.',
    },
    {
      q: 'The outbox relay publishes 2,000 events per second. How big is the outbox after a 10-minute relay outage, and what does that tell you?',
      a: 'About 1.2 million unsent rows. The table must be indexed on unsent rows and cleaned regularly, and the relay needs enough throughput to catch up faster than new rows arrive.',
    },
    {
      q: 'Choreography or orchestration for a 6-step onboarding flow with branching? Why?',
      a: 'Orchestration. With branching and many steps, a single place that holds the state machine is far easier to debug, monitor and change than events bouncing between six services.',
    },
  ],
  exercise:
    'Add an `outbox` table to your chat database and write the message plus a `message.created` event in one transaction. Build a relay that polls every 200 ms and publishes to your queue, and make the notification consumer idempotent with a `processed_events` table. Kill the relay mid-batch and confirm no notification is lost or sent twice.',
  sources: [
    { source: 'msPatterns', at: 'Ch. 3, Interprocess communication (transactional outbox); Ch. 4, Managing transactions with sagas' },
    { source: 'ddia', at: 'Ch. 9, Consistency and Consensus (atomic commit and 2PC)' },
    { source: 'sagas' },
    { source: 'xu2', at: 'Ch. 11, Payment system' },
  ],
}

export default lesson
