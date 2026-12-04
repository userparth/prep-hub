import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'caching-and-cdn',
  summary:
    'A cache keeps a copy of data closer to where it is used so most reads skip the slow path. Caches live at many layers: the client, a **CDN** at the network edge, an in-process map, a shared store such as Redis, and the database buffer pool. The hard parts are deciding **what may be stale and for how long**, keeping copies **invalidated** correctly, and surviving the moment the cache is cold or a hot key expires.',
  example: {
    title: 'Caching in the chat app',
    body: `- **Avatars and attachments** live in object storage behind a CDN with \`Cache-Control: public, max-age=31536000, immutable\` and content-hashed URLs; a new avatar gets a new URL, so nothing needs purging.
- **User profiles** use cache-aside in Redis: \`GET user:7\`, on a miss read Postgres and \`SET user:7 ... EX 300\`. A profile edit deletes the key.
- **Recent messages** of busy conversations: the last 50 per conversation are kept in a Redis list capped with \`LTRIM\`, written on send, so opening a chat rarely hits the database.

With a 95% hit rate on 20k profile reads/s, Postgres sees only 1k reads/s.`,
  },
  internals: [
    {
      heading: 'Read and write patterns',
      body: `- **Cache-aside** (lazy loading): the app reads the cache, on a miss loads from the DB and fills the cache. Simple and the most common; first reads are slow.
- **Read-through**: the cache library loads from the DB itself on a miss.
- **Write-through**: writes go to cache and DB together; the cache is always warm but writes are slower.
- **Write-behind**: writes go to cache and are flushed to the DB later; fast but can lose data if the cache dies.`,
    },
    {
      heading: 'Invalidation and consistency',
      body: `Prefer **delete on write** over update on write: updating the cache from two concurrent writers can leave the older value cached. Even delete has a race: a reader misses, reads the old DB value, the writer commits and deletes, then the reader writes the old value back. Short TTLs bound how long such errors live; versioned keys (\`user:7:v12\`) or deleting again after a short delay close most gaps. For many services, invalidations are driven from the DB's change stream (CDC) so no code path is forgotten.`,
    },
    {
      heading: 'Eviction and sizing',
      body: `When memory is full the cache evicts by policy: **LRU** (least recently used, the usual default), **LFU** (least frequently used, better when some keys are steadily popular), or TTL-first. Size the cache for the hot working set, not all data: if 20% of users make 80% of reads, caching that 20% captures most of the benefit. Watch the hit ratio and eviction rate together.`,
    },
    {
      heading: 'Failure modes: stampedes and hot keys',
      body: `- **Cache stampede**: a popular key expires and thousands of requests hit the DB at once. Fix with request coalescing (one loader per key, others wait), a short lock, or refreshing early with randomness before expiry.
- **Hot key**: one key (a celebrity's profile, a 100k-member group) overloads one cache shard. Fix with a small in-process cache in front, or by replicating the key under several names.
- **Cold start**: after a cache restart the DB takes full load. Warm it gradually or limit DB concurrency.
- **Penetration**: requests for keys that do not exist always miss; cache the negative result briefly or use a Bloom filter.`,
    },
    {
      heading: 'How a CDN works',
      body: `A CDN runs many edge servers (points of presence) worldwide. DNS or anycast routes each user to a nearby edge. On a request, the edge serves the object if it has a fresh copy; otherwise it fetches from the origin (often through a regional mid-tier to shield the origin), stores it and serves it. Freshness is controlled by HTTP headers: \`Cache-Control: max-age\`, \`s-maxage\` for shared caches, \`ETag\` for cheap revalidation (\`304 Not Modified\`), and \`Vary\` to keep separate copies per encoding or language. Purges remove objects early, but versioned URLs avoid needing them.`,
    },
  ],
  tradeoffs: [
    'Caching cuts latency and DB load but introduces staleness; every cached item needs an explicit answer to "how stale is acceptable?".',
    'Long TTLs give high hit rates and stale data; short TTLs are fresher but send more load to the origin.',
    'Write-behind is fast but risks losing writes; write-through is safe but adds write latency.',
    'A CDN offloads static and cacheable content cheaply, but private or per-user data must be marked `private` or it can leak to other users.',
    'A cache that the system cannot survive losing is really a database; plan DB capacity for a cold cache.',
  ],
  diagrams: [
    {
      kind: 'flow',
      nodes: [
        { id: 'u', label: 'Client', sub: 'browser cache', col: 0, row: 1, tone: 'client' },
        { id: 'cdn', label: 'CDN edge', sub: 'avatars, attachments', col: 1, row: 0, tone: 'infra' },
        { id: 'obj', label: 'Object storage', sub: 'origin for media', col: 2, row: 0, tone: 'data' },
        { id: 'api', label: 'Chat API', sub: 'in-process LRU', col: 1, row: 2, tone: 'service' },
        { id: 'rd', label: 'Redis', sub: 'profiles, last 50 msgs', col: 2, row: 2, tone: 'data' },
        { id: 'db', label: 'Postgres', sub: 'source of truth', col: 3, row: 1, tone: 'data' },
      ],
      edges: [
        { from: 'u', to: 'cdn', label: 'GET /media' },
        { from: 'cdn', to: 'obj', label: 'on miss', dashed: true },
        { from: 'u', to: 'api', label: 'GET /api' },
        { from: 'api', to: 'rd', label: '1. GET key' },
        { from: 'api', to: 'db', label: '2. miss: query', dashed: true },
        { from: 'db', to: 'rd', label: 'CDC: delete', dashed: true },
      ],
      caption: 'Static media is served from the edge; dynamic reads go cache-aside through Redis, with the DB as the source of truth.',
    },
    {
      kind: 'sequence',
      actors: ['App A', 'Redis', 'Postgres', 'App B'],
      steps: [
        { from: 'App A', to: 'Redis', label: 'GET user:7 → miss' },
        { from: 'App A', to: 'Postgres', label: 'SELECT user 7 (old name)' },
        { from: 'App B', to: 'Postgres', label: 'UPDATE name, commit' },
        { from: 'App B', to: 'Redis', label: 'DEL user:7' },
        { from: 'App A', to: 'Redis', label: 'SET user:7 old name, EX 300' },
        { from: 'App B', to: 'Redis', label: 'DEL again after 1s', dashed: true },
      ],
      caption: 'A slow reader can re-cache a stale value after the writer deleted it; a TTL or a delayed second delete bounds the damage.',
    },
  ],
  practice: [
    {
      q: 'Why delete the cache key on write instead of updating it with the new value?',
      a: 'Two concurrent writers can update the DB in one order and the cache in the other, leaving the older value cached indefinitely. Deleting forces the next read to load the committed value.',
    },
    {
      q: 'Profile reads are 20k/s and the DB handles 2k/s comfortably. What hit rate do you need, and what happens if Redis restarts?',
      a: 'At least 90% (20k × 0.1 = 2k). On a restart the hit rate drops to near zero and the DB sees 20k/s, so you need warming, request coalescing or concurrency limits to survive cold start.',
    },
    {
      q: 'What is a cache stampede and two ways to prevent it?',
      a: 'Many requests miss the same expired hot key and all hit the DB at once. Coalesce loads so only one request refills the key, or refresh popular keys early with a randomised expiry so they never all expire together.',
    },
    {
      q: 'Why are content-hashed URLs better than purging for CDN assets?',
      a: 'A new version gets a new URL, so the old one can be cached forever and no edge can serve the wrong version. Purges are asynchronous across many edges and can miss browser caches.',
    },
    {
      q: 'What Cache-Control header should an API response with a user\'s private messages have, and why?',
      a: '`Cache-Control: private, no-store` (or at least `private`), so shared caches such as CDNs and proxies never store it and serve it to someone else.',
    },
  ],
  exercise:
    'Add cache-aside for `GET /users/:id` in your chat API with Redis and a 5-minute TTL, delete on profile update, and expose hit/miss counters. Load-test with k6 at 2k req/s, then restart Redis mid-test and watch DB load spike. Add request coalescing (a per-key in-flight promise map) and repeat.',
  sources: [
    { source: 'xu1', at: 'Ch. 1, Scale from zero to millions of users (cache and CDN sections)' },
    { source: 'cfCdn' },
    { source: 'rfc9111', at: 'Section 5.2, Cache-Control' },
    { source: 'rfc9110', at: 'Section 8.8, Validator Fields (ETag)' },
    { source: 'ddia', at: 'Ch. 11, Stream Processing (change data capture)' },
  ],
}

export default lesson
