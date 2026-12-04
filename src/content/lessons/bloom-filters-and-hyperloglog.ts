import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'bloom-filters-and-hyperloglog',
  summary:
    'Bloom filters and HyperLogLog are probabilistic data structures that trade a small, known error for huge memory savings. A **Bloom filter** answers "have I seen this item?" with no false negatives and a tunable false-positive rate. **HyperLogLog (HLL)** answers "how many distinct items have I seen?" in a few kilobytes, with a standard error of about 1.04/√m for m registers.',
  example: {
    title: 'Dedup and daily active users in the notification service',
    body: `The notification service must not send the same push twice when Kafka redelivers an event.

- A Bloom filter of notification ids seen in the last hour sits in memory. If the filter says "not seen", send immediately. If it says "maybe seen", check the exact store (Redis set) before sending. Most lookups never touch Redis.
- For "distinct users who opened a notification today", each open event does \`PFADD opens:2026-12-02 <userId>\` in Redis. \`PFCOUNT\` returns the estimate from about 12 KB per day, whether there are 1,000 or 50 million users.`,
  },
  internals: [
    {
      heading: 'Bloom filter: bits and hashes',
      body: `A Bloom filter is a bit array of size **m** plus **k** hash functions. To add an item, hash it k times and set those k bits. To query, check the same k bits: if any is 0, the item was definitely never added; if all are 1, it was probably added.

False negatives are impossible because bits are only ever set. False positives happen when other items happened to set all k bits. Plain Bloom filters cannot delete; a **counting Bloom filter** uses small counters instead of bits to allow it.`,
    },
    {
      heading: 'False-positive rate and sizing',
      body: `After inserting **n** items, the false-positive probability is approximately:

\`\`\`
p ≈ (1 - e^(-k·n/m))^k
\`\`\`

For given m and n, the best number of hashes is \`k = (m/n) · ln 2\`. Solving for the bit count needed to hit a target p:

\`\`\`
m = -n · ln(p) / (ln 2)^2
\`\`\`

Rule of thumb: about **9.6 bits per item for 1%**, and each extra ~4.8 bits per item cuts p by 10×. Ten million items at 1% need about 96 Mbit ≈ 12 MB and k ≈ 7.`,
    },
    {
      heading: 'HyperLogLog: counting with leading zeros',
      body: `Hash each item to a uniform bit string. A run of r leading zeros is seen with probability 2^-(r+1), so the longest run observed hints at how many distinct values passed by. One observation is very noisy, so HLL splits the stream: the first b bits of the hash choose one of **m = 2^b registers**, and each register keeps the maximum "position of first 1-bit" seen in the remaining bits.

The estimate combines registers with a **harmonic mean** (which damps outliers) times a bias-correcting constant, plus small-range and large-range corrections. Duplicates do not change any register, so the count is of distinct items.`,
    },
    {
      heading: 'HLL accuracy and merging',
      body: `The standard error is about **1.04 / √m**. With m = 16,384 registers (as in Redis), error ≈ 0.81% and each register needs only 6 bits, so about 12 KB total.

Two HLLs built with the same m and hash merge by taking the per-register maximum. That makes them ideal for sharded counting: count per partition or per hour, then merge for the day or the week (\`PFMERGE\` in Redis).`,
    },
    {
      heading: 'Where they show up',
      body: `- Bloom filters: LSM-tree storage engines (Cassandra, RocksDB) skip SSTables that cannot hold a key; web crawlers skip seen URLs; caches avoid lookups for keys that do not exist.
- HLL: unique visitors, distinct search queries, cardinality estimates in query planners and analytics systems.`,
    },
  ],
  tradeoffs: [
    'Bloom filters never miss a stored item but give false positives, so they suit "skip expensive work" checks backed by an exact store.',
    'A Bloom filter must be sized for n up front; overfill it and the false-positive rate climbs fast. Rotate or use scalable variants.',
    'HLL gives distinct counts only: you cannot list the members or ask whether one item is present.',
    'Both lose exactness forever; if you need an exact answer (billing, compliance), store the real data.',
  ],
  diagrams: [
    {
      kind: 'flow',
      nodes: [
        { id: 'ev', label: 'Notify event', sub: 'from Kafka', col: 0, row: 1, tone: 'queue' },
        { id: 'bf', label: 'Bloom filter', sub: 'in memory, ~1% FP', col: 1, row: 1, tone: 'infra' },
        { id: 'send', label: 'Send push', sub: 'definitely new', col: 2, row: 0, tone: 'service' },
        { id: 'redis', label: 'Exact store', sub: 'Redis set, last hour', col: 2, row: 2, tone: 'data' },
        { id: 'skip', label: 'Drop duplicate', sub: 'already sent', col: 3, row: 2, tone: 'note' },
      ],
      edges: [
        { from: 'ev', to: 'bf', label: 'check id' },
        { from: 'bf', to: 'send', label: 'not seen' },
        { from: 'bf', to: 'redis', label: 'maybe seen' },
        { from: 'redis', to: 'send', label: 'absent', dashed: true },
        { from: 'redis', to: 'skip', label: 'present' },
      ],
      caption: 'The filter answers most checks alone; only "maybe" answers pay for the exact lookup.',
    },
    {
      kind: 'stack',
      layers: [
        { label: 'Item → 64-bit hash', detail: 'Uniform hash so every bit pattern is equally likely', tone: 'service' },
        { label: 'First b bits → register', detail: 'm = 2^b registers; Redis uses b = 14, so 16,384 registers', tone: 'infra' },
        { label: 'Rest → first 1-bit pos', detail: 'Register keeps the maximum position seen (fits in 6 bits)', tone: 'data' },
        { label: 'Harmonic mean estimate', detail: 'Bias-corrected; standard error about 1.04/√m', tone: 'note' },
      ],
      caption: 'HLL splits one noisy signal into many registers and averages them to get a stable estimate.',
    },
  ],
  practice: [
    {
      q: 'Why can a Bloom filter have false positives but never false negatives?',
      a: 'Adding an item only sets bits to 1 and nothing resets them, so an added item always finds its k bits set. A different item can find its k bits set by a mix of other items, which is a false positive.',
    },
    {
      q: 'Size a Bloom filter for 100 million message ids at a 1% false-positive rate.',
      a: 'About 9.6 bits per item: 100M × 9.6 ≈ 960 Mbit ≈ 120 MB, with k ≈ 7 hash functions.',
    },
    {
      q: 'You want HLL error near 2%. How many registers?',
      a: '1.04/√m = 0.02 gives √m = 52, so m ≈ 2,700; round up to the power of two 4,096 (error about 1.6%).',
    },
    {
      q: 'How do you get weekly unique users from hourly HLLs?',
      a: 'Merge the 168 hourly sketches by taking the maximum of each register. Summing hourly counts would double-count users active in several hours.',
    },
    {
      q: 'Why is a Bloom filter a good fit in front of an LSM tree read?',
      a: 'A read may otherwise check many SSTables on disk. A per-SSTable filter lets the engine skip files that cannot contain the key, so most negative lookups cost no disk read.',
    },
  ],
  exercise:
    'Add a Bloom filter (for example the `bloom-filters` npm package or Redis `BF.ADD` if RedisBloom is available) in front of notification dedup, sized for one hour of events at 1%. Log how often it says "maybe" and how often the exact store confirms it. Then add `PFADD`/`PFCOUNT` for daily active chat users and compare against an exact `SCARD` on a test day.',
  sources: [
    { source: 'bloom' },
    { source: 'hll' },
    { source: 'redisHll' },
    { source: 'ddia', at: 'Ch. 3, Storage and Retrieval' },
    { source: 'xu1', at: 'Ch. 9, Web crawler (Bloom filter mentioned for URL dedup)' },
  ],
}

export default lesson
