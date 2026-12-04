import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'snowflake-ids',
  summary:
    'A **Snowflake ID** is a 64-bit integer made of a timestamp, a machine id and a per-machine sequence number. Every node can generate unique ids on its own, with no coordination, and ids sort roughly by creation time. That makes them a good fit for message ids, where you need uniqueness at high rate and time order for pagination.',
  example: {
    title: 'Message ids in the chat system',
    body: `Each chat API instance gets a worker id at startup and generates ids locally. A message created at 2026-03-01 12:00:00.123 on worker 17, as the 5th id in that millisecond, gets:

\`\`\`
timestamp = now_ms - custom_epoch   (41 bits)
worker    = 17                      (10 bits)
sequence  = 4                       (12 bits)
id = (timestamp << 22) | (worker << 12) | sequence
\`\`\`

Loading history is then \`WHERE chat_id = ? AND id < :cursor ORDER BY id DESC LIMIT 50\`, using the id as both the key and the time-ordered cursor.`,
  },
  internals: [
    {
      heading: 'The bit layout',
      body: `- 1 bit: sign, always 0 so the id is a positive signed 64-bit integer.
- 41 bits: milliseconds since a custom epoch. 2^41 ms ≈ 69.7 years.
- 10 bits: machine id, up to 1,024 generators (often split as 5 bits datacenter + 5 bits worker).
- 12 bits: sequence within one millisecond, 4,096 ids per ms per machine, about 4.1M ids/s per node.

The bit split is a choice: fewer sequence bits and more machine bits, or a seconds-based timestamp, are common variants.`,
    },
    {
      heading: 'Generating an id',
      body: `\`\`\`
ts = now_ms()
if ts == last_ts:
    seq = (seq + 1) & 4095
    if seq == 0: ts = wait_until_next_ms(last_ts)
else:
    seq = 0
last_ts = ts
return ((ts - EPOCH) << 22) | (worker_id << 12) | seq
\`\`\`

It is a few nanoseconds of CPU, needs no network call and no lock beyond the local one.`,
    },
    {
      heading: 'Assigning worker ids',
      body: `Two generators with the same worker id will eventually produce duplicates. Worker ids must be unique among live nodes: from config, from a ZooKeeper/etcd lease, or from a pod ordinal in a StatefulSet. With leases, a node that loses its lease must stop generating ids before another node can take that worker id.`,
    },
    {
      heading: 'Clock problems',
      body: `The design trusts the local clock. If NTP moves the clock **backwards**, the generator could repeat a timestamp it already used. Implementations detect \`ts < last_ts\` and either wait until the clock catches up (fine for a few ms) or refuse to issue ids and alert. Ordering across machines is only **roughly** by time: clock skew of a few ms means two ids from different nodes may not reflect the true order of events.`,
    },
    {
      heading: 'Alternatives',
      body: `- **UUIDv4**: 128 random bits, no coordination, but not sortable, and random inserts fragment B-tree indexes.
- **UUIDv7**: 48-bit Unix ms timestamp plus random bits; time-sortable and coordination-free, at 128 bits.
- **DB auto-increment**: simple and strictly ordered, but one writer is a bottleneck and a single point of failure; multi-master variants use step offsets.
- **Ticket server / range allocation**: a central service hands out blocks of 1,000 ids; nodes allocate locally from their block.`,
    },
  ],
  tradeoffs: [
    'Snowflake ids fit in 64 bits and sort by time, but depend on unique worker ids and a well-behaved clock.',
    'Ids leak creation time and roughly how busy a node is; do not use them where that information is sensitive.',
    'UUIDv7 removes worker-id management at the cost of 128-bit keys and larger indexes.',
    'Order is only k-sorted across machines; if you need strict order per chat, use a per-chat sequence assigned by the partition owner.',
    'JavaScript numbers lose precision above 2^53, so send 64-bit ids to browsers as strings.',
  ],
  diagrams: [
    {
      kind: 'stack',
      layers: [
        { label: 'Bit 63 · sign (1)', detail: 'Always 0, keeps the id positive in signed 64-bit types', tone: 'note' },
        { label: 'Bits 62–22 · time (41)', detail: 'Milliseconds since a custom epoch; ~69.7 years of range', tone: 'data' },
        { label: 'Bits 21–12 · node (10)', detail: 'Datacenter + worker id; up to 1,024 generators', tone: 'infra' },
        { label: 'Bits 11–0 · seq (12)', detail: 'Counter within one ms; 4,096 ids per ms per machine', tone: 'service' },
      ],
      caption: 'Putting time in the high bits is what makes ids sort by creation time.',
    },
    {
      kind: 'flow',
      nodes: [
        { id: 'coord', label: 'etcd / ZooKeeper', sub: 'leases worker ids', col: 0, row: 1, tone: 'infra' },
        { id: 'a', label: 'Chat API #1', sub: 'worker 1, local gen', col: 1, row: 0, tone: 'service' },
        { id: 'b', label: 'Chat API #2', sub: 'worker 2, local gen', col: 1, row: 2, tone: 'service' },
        { id: 'ntp', label: 'NTP', sub: 'keeps clocks close', col: 2, row: 3, tone: 'note' },
        { id: 'db', label: 'Messages table', sub: 'PK (chat_id, id)', col: 3, row: 0, tone: 'data' },
      ],
      edges: [
        { from: 'coord', to: 'a', label: 'once at boot', dashed: true },
        { from: 'coord', to: 'b', label: 'once at boot', dashed: true },
        { from: 'ntp', to: 'a', dashed: true },
        { from: 'ntp', to: 'b', dashed: true },
        { from: 'a', to: 'db', label: 'insert id' },
        { from: 'b', to: 'db', label: 'insert id' },
      ],
      caption: 'Coordination happens only when a worker id is assigned; after that each node generates ids with no network call.',
    },
  ],
  practice: [
    {
      q: 'How many ids per second can one Snowflake node issue, and what happens if it needs more?',
      a: '4,096 per ms, about 4.1M per second. When the sequence wraps within a millisecond, the generator waits for the next millisecond, so callers see a tiny delay rather than a duplicate.',
    },
    {
      q: 'The custom epoch is 2020-01-01. When do 41-bit timestamps run out?',
      a: '2^41 ms is about 69.7 years, so around 2089. A recent custom epoch is used precisely so the range is not wasted on years before the system existed.',
    },
    {
      q: 'NTP steps a node clock back by 50 ms. What should the generator do?',
      a: 'Detect that now is less than the last timestamp and wait 50 ms before issuing ids, or refuse with an error for larger jumps. Issuing ids immediately could repeat a timestamp and sequence already used.',
    },
    {
      q: 'Why are Snowflake ids friendlier to B-tree indexes than UUIDv4?',
      a: 'New ids are mostly increasing, so inserts land at the right edge of the index and pages stay full and cache-hot. Random UUIDs insert all over the tree, causing page splits and poor cache use.',
    },
    {
      q: 'Is ordering by Snowflake id enough to show chat messages in true send order?',
      a: 'Only roughly. Ids from different nodes can be out of order by the clock skew. If exact per-chat order matters, assign a per-chat sequence at a single owner, such as the Kafka partition consumer for that chat.',
    },
  ],
  exercise:
    'Write a Snowflake generator for the chat API with a configurable epoch and worker id. Generate 1M ids across 8 threads and assert no duplicates and per-thread monotonic order. Then simulate a clock step back of 20 ms and make the generator wait instead of repeating ids.',
  sources: [
    { source: 'snowflake' },
    { source: 'rfc9562', at: 'UUID version 7' },
    { source: 'xu1', at: 'Ch. 7, Unique ID generator in distributed systems' },
    { source: 'ddia', at: 'Ch. 8, The Trouble with Distributed Systems (unreliable clocks)' },
  ],
}

export default lesson
