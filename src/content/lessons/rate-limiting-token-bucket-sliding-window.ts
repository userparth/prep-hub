import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'rate-limiting-token-bucket-sliding-window',
  summary:
    'A rate limiter caps how many requests a client (user, API key, IP) may make in a period, protecting the system from abuse and overload. **Token bucket** allows short bursts up to a fixed size while enforcing an average rate. **Sliding window** algorithms count requests over the last N seconds and avoid the double burst that fixed windows allow at their edges.',
  example: {
    title: 'Limiting message sends per user',
    body: `Each user may send **5 messages per second on average, with bursts up to 20** (someone pasting several lines quickly is fine; a script flooding a channel is not).

- Token bucket per user: capacity \`20\`, refill \`5\` tokens per second.
- State lives in Redis: \`rl:{userId} → {tokens, lastRefillMs}\`, updated by one Lua script so check-and-take is atomic across all gateway instances.
- When empty, the gateway returns \`429 Too Many Requests\` with \`Retry-After: 1\`, and the client shows "slow down".`,
  },
  internals: [
    {
      heading: 'Token bucket math',
      body: `State per key: \`tokens\` and \`last\` (timestamp). On each request at time \`now\`:

\`\`\`
tokens = min(capacity, tokens + (now - last) * rate)
last = now
if tokens >= 1: tokens -= 1; allow
else: reject
\`\`\`

No timer is needed: refill is computed lazily from elapsed time. Long-run throughput is \`rate\`; the most that can pass in any window of length \`t\` is \`capacity + rate * t\`. **Leaky bucket** is the close cousin that drains a queue at a constant rate, smoothing output instead of allowing bursts.`,
    },
    {
      heading: 'Fixed window and its edge burst',
      body: `Keep a counter per key per window, e.g. \`INCR rl:{user}:{minute}\` with a TTL. Simple and cheap, but a client can send the full limit at 12:00:59 and again at 12:01:00, doubling the rate across the boundary.`,
    },
    {
      heading: 'Sliding window log and counter',
      body: `- **Sliding log**: store each request timestamp (a Redis sorted set), drop entries older than the window, count the rest. Exact, but memory grows with the limit.
- **Sliding window counter**: keep counts for the current and previous fixed windows and weight the previous one by how much of it still overlaps:

\`\`\`
estimate = current + previous * (1 - elapsedInCurrent / windowLength)
\`\`\`

Two counters per key and close enough in practice; it assumes requests in the previous window were evenly spread.`,
    },
    {
      heading: 'Distributed enforcement',
      body: `With many gateway instances, the limit must be shared. Options:

- **Central store** (Redis) with an atomic Lua script or \`INCR\`; adds a network hop per request and a dependency to fail open or closed on.
- **Local limits** of \`limit / instances\`: no hop, but unfair when load is uneven.
- **Local buckets that sync** periodically: fast, slightly over-admits.

Read-modify-write without atomicity lets two instances both see one token and both take it.`,
    },
    {
      heading: 'Where and how to reject',
      body: `Limit at the edge (gateway) per client, and again inside services per tenant or per dependency. Return \`429\` with \`Retry-After\` and, commonly, headers showing limit and remaining quota. For overload rather than abuse, shed the least important traffic first (typing indicators before messages).`,
    },
  ],
  tradeoffs: [
    'Token bucket allows friendly bursts and needs two numbers per key, but a full bucket lets a burst of `capacity` hit the backend at once.',
    'Fixed windows are the cheapest to implement but allow up to twice the limit across a boundary.',
    'Sliding logs are exact but cost memory per request; sliding counters are cheap approximations.',
    'A central Redis limiter is consistent across instances but adds latency and a failure point; decide whether to fail open or closed.',
  ],
  diagrams: [
    {
      kind: 'flow',
      nodes: [
        { id: 'c', label: 'Chat client', sub: 'POST /messages', col: 0, row: 1, tone: 'client' },
        { id: 'g', label: 'API gateway', sub: 'limiter middleware', col: 1, row: 1, tone: 'infra' },
        { id: 'r', label: 'Redis', sub: 'rl:{userId} bucket', col: 2, row: 0, tone: 'data' },
        { id: 'api', label: 'Chat API', sub: 'allowed requests', col: 3, row: 1, tone: 'service' },
        { id: 'rej', label: '429 response', sub: 'Retry-After: 1', col: 2, row: 2, tone: 'note' },
      ],
      edges: [
        { from: 'c', to: 'g' },
        { from: 'g', to: 'r', label: 'Lua: take 1', both: true },
        { from: 'g', to: 'api', label: 'token taken' },
        { from: 'g', to: 'rej', label: 'bucket empty' },
      ],
      caption: 'Every gateway instance checks the same bucket in Redis atomically, so the limit holds across the fleet.',
    },
    {
      kind: 'stack',
      layers: [
        { label: 'Fixed window', detail: 'One counter per minute; up to 2× the limit across a boundary', tone: 'note' },
        { label: 'Sliding window log', detail: 'Timestamps per request; exact, memory grows with the limit', tone: 'data' },
        { label: 'Sliding window counter', detail: 'Two counters, weighted overlap; cheap and nearly exact', tone: 'service' },
        { label: 'Token bucket', detail: 'Tokens + timestamp; average rate with bursts up to capacity', tone: 'infra' },
        { label: 'Leaky bucket', detail: 'Queue drained at a fixed rate; smooth output, adds waiting', tone: 'queue' },
      ],
      caption: 'Each algorithm trades memory, precision and burst behaviour differently.',
    },
  ],
  practice: [
    {
      q: 'Bucket capacity 20, refill 5/s. The bucket is empty. A client waits 3 s, then sends 30 requests instantly. How many pass?',
      a: '3 s × 5 = 15 tokens accumulate (below the cap of 20), so 15 pass and 15 are rejected.',
    },
    {
      q: 'Limit is 100 per minute using a sliding window counter. Previous minute had 80, current has 30, and we are 25% into the current minute. Allow the next request?',
      a: 'Estimate = 30 + 80 × 0.75 = 90, which is under 100, so allow it.',
    },
    {
      q: 'Why must the Redis check-and-decrement be atomic?',
      a: 'Two gateway instances could both read one remaining token and both decrement, admitting two requests. A Lua script or `INCR`-based check runs as one step on the Redis server.',
    },
    {
      q: 'Redis is down. Should the limiter fail open or closed for message sends?',
      a: 'Usually fail open with a conservative local per-instance limit: blocking every message is worse than briefly loose limits. For costly or abuse-prone endpoints such as signups, failing closed can be right.',
    },
    {
      q: '2 million active users, one bucket each in Redis at about 100 bytes per key. Memory?',
      a: 'About 200 MB, comfortably one Redis instance. Use TTLs so idle users\' keys expire.',
    },
  ],
  exercise:
    'Add a token-bucket limiter to your chat gateway backed by a Redis Lua script (capacity 20, rate 5/s per user). Return `429` with `Retry-After`. Fire 100 messages from a script, confirm about 20 pass immediately and about 5 per second after, then run two gateway instances and confirm the limit is shared.',
  sources: [
    { source: 'xu1', at: 'Ch. 4, Rate limiter' },
    { source: 'sre', at: 'Ch. 21, Handling Overload' },
    { source: 'rfc9110', at: 'Retry-After header field' },
    { source: 'msPatterns', at: 'Ch. 8, External API patterns (API gateway)' },
  ],
}

export default lesson
