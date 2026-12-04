import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'idempotency',
  summary:
    'An operation is **idempotent** if doing it many times has the same effect as doing it once. In distributed systems a timeout does not tell you whether the request ran, so clients retry, queues redeliver, and duplicates are normal. Idempotency keys and deduplication make those retries safe.',
  example: {
    title: 'The double-sent message',
    body: `A user on a train taps Send. The request reaches the server and the message is stored, but the response is lost in a tunnel. The app times out and retries. Without protection, the chat shows the message twice.

Fix: the app creates a \`client_msg_id\` (a UUID) when the user taps Send and includes it in every retry. The server stores messages with a unique constraint on \`(sender_id, client_msg_id)\`. The retry hits the constraint, and the server returns the original message id and timestamp instead of inserting again.`,
  },
  internals: [
    {
      heading: 'Naturally idempotent vs not',
      body: `In HTTP, \`GET\`, \`PUT\` and \`DELETE\` are defined as idempotent; \`POST\` and \`PATCH\` are not. "Set read pointer to message 900" is idempotent; "increment unread count" is not.

A good trick is to redesign operations to be naturally idempotent: send absolute values instead of deltas, and conditional updates such as \`UPDATE ... SET last_read = 900 WHERE last_read < 900\`.`,
    },
    {
      heading: 'Idempotency keys',
      body: `For operations that create something, the client sends a unique key (header \`Idempotency-Key\`). The server keeps a table:

\`\`\`
key | request_hash | status | response | created_at
\`\`\`

- First time: insert the key with status \`in_progress\`, do the work, store the response.
- Same key again, completed: return the stored response without redoing the work.
- Same key, still \`in_progress\`: return 409 or wait; never run it twice.
- Same key, different request body: reject; it is a client bug.

Keys expire after a window, for example 24 hours.`,
    },
    {
      heading: 'Atomicity is the hard part',
      body: `The key record and the side effect must commit together. If you insert the message and then crash before saving the key, a retry inserts it again. Put both writes in one database transaction, or make the side effect itself carry the key (a unique constraint on the business row). When the side effect is in another system, such as a payment provider, pass your key through to it.`,
    },
    {
      heading: 'Deduplicating consumers',
      body: `Kafka and most queues deliver at least once, so consumers must dedupe. Options:

- Store processed event ids in a table with a unique key, in the same transaction as the effect.
- Use a Redis \`SET event_id 1 NX EX 86400\` before a non-transactional side effect (cheaper, but a crash between the set and the effect can lose the effect).
- Compare a per-entity version or sequence number and ignore anything not newer.`,
    },
    {
      heading: 'Retries that do not hurt',
      body: `Idempotency makes retries safe; it does not make them cheap. Retry only on errors that might succeed (timeouts, 503, 429), use exponential backoff with jitter, cap attempts, and keep a retry budget so a failing dependency is not hit with several times its normal load.`,
    },
  ],
  tradeoffs: [
    'An idempotency table adds a write to every request, and storage that grows with traffic until keys expire.',
    'A long key window catches late retries but costs more storage; a short one risks duplicates from slow clients or replayed queues.',
    'Database-transactional dedup is correct but couples the key store to the data store; Redis dedup is fast but has crash windows.',
    'Naturally idempotent designs (absolute values, conditional writes) need no extra storage but are not always possible.',
  ],
  diagrams: [
    {
      kind: 'sequence',
      actors: ['App', 'Chat API', 'DB'],
      steps: [
        { from: 'App', to: 'Chat API', label: 'POST /messages, key=k1' },
        { from: 'Chat API', to: 'DB', label: 'BEGIN; insert key k1 + message' },
        { from: 'DB', to: 'Chat API', label: 'COMMIT ok, msg m_77' },
        { from: 'Chat API', to: 'App', label: '201 m_77 (response lost)', dashed: true },
        { from: 'App', to: 'App', label: 'Timeout, retry with backoff' },
        { from: 'App', to: 'Chat API', label: 'POST /messages, key=k1' },
        { from: 'Chat API', to: 'DB', label: 'Lookup k1: completed' },
        { from: 'Chat API', to: 'App', label: '201 m_77 (stored response)' },
      ],
      caption: 'The retry finds the key already committed and returns the same response instead of creating a second message.',
    },
    {
      kind: 'flow',
      nodes: [
        { id: 'k', label: 'Kafka topic', sub: 'at-least-once', col: 0, row: 1, tone: 'queue' },
        { id: 'c', label: 'Notify consumer', col: 1, row: 1, tone: 'service' },
        { id: 'seen', label: 'Processed ids', sub: 'unique event_id', col: 2, row: 0, tone: 'data' },
        { id: 'skip', label: 'Skip duplicate', sub: 'commit offset', col: 2, row: 2, tone: 'note' },
        { id: 'push', label: 'Push provider', sub: 'collapse key = event_id', col: 3, row: 0, tone: 'infra' },
      ],
      edges: [
        { from: 'k', to: 'c' },
        { from: 'c', to: 'seen', label: 'insert id' },
        { from: 'c', to: 'skip', label: 'already seen', dashed: true },
        { from: 'seen', to: 'push', label: 'new: send' },
      ],
      caption: 'A consumer records each event id before acting, so a redelivered event is skipped rather than sent twice.',
    },
  ],
  practice: [
    {
      q: 'Why is a timeout the core reason idempotency matters?',
      a: 'After a timeout the caller cannot tell if the request never arrived, ran and lost its response, or is still running. Retrying is the only safe way forward, and it is only safe if repeated execution has no extra effect.',
    },
    {
      q: 'Who should generate the idempotency key, client or server, and when?',
      a: 'The client, once per user intent (when Send is tapped), reused for every retry of that intent. A server-generated key cannot link a retry to the original request.',
    },
    {
      q: 'Two retries with the same key arrive at two servers at the same moment. What prevents double execution?',
      a: 'An atomic insert of the key with a unique constraint (or a conditional put). Only one insert wins; the other sees the key in progress and returns 409 or waits for the stored result.',
    },
    {
      q: 'Make "mark chat read up to message 900" safe to retry and to reorder.',
      a: 'Send the absolute message id, not a count, and update with `WHERE last_read < 900`. Replays and late arrivals of older values have no effect.',
    },
    {
      q: 'Estimate storage for idempotency keys: 2k writes/s, 24 h window, 200 bytes per row.',
      a: '2,000 × 86,400 ≈ 173M rows × 200 B ≈ 35 GB. Store a hash of the response or only the created id, and expire rows with a TTL or partition drops.',
    },
  ],
  exercise:
    'Add `client_msg_id` to the chat send endpoint with a unique index on `(sender_id, client_msg_id)` and return the original message on conflict. Write a test that sends the same request 10 times concurrently and asserts exactly one row. Then add event-id dedup to the notification consumer and replay its topic from the start.',
  sources: [
    { source: 'awsIdem' },
    { source: 'stripeIdem' },
    { source: 'rfc9110', at: 'Idempotent Methods' },
    { source: 'awsBackoff' },
    { source: 'ddia', at: 'Ch. 11, Stream Processing; Ch. 12, The Future of Data Systems' },
  ],
}

export default lesson
