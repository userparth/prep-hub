import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'cap-pacelc-strong-vs-eventual-consistency',
  summary:
    '**CAP** says that during a network partition a replicated system must choose between staying consistent (linearizable) and staying available on both sides. **PACELC** adds the everyday case: even with no partition, you trade **latency** against **consistency**. Strong consistency makes replicas look like one copy; eventual consistency only promises that replicas converge once writes stop.',
  example: {
    title: 'Read receipts vs message order',
    body: `Your chat store has replicas in two regions.

- **Read receipts and presence** can be eventual: if a "seen" tick shows up 500 ms late, nobody is harmed, and each region can accept writes locally even if the link between regions is down.
- **Message sequence numbers** in a conversation need one authority: two regions must never both assign seq 1042. That counter lives in a single leader (or a consensus group). During a partition, the region cut off from the leader refuses to send messages rather than create a fork.

Same app, different choices per piece of data.`,
  },
  internals: [
    {
      heading: 'What CAP actually says',
      body: `In the Gilbert–Lynch proof, **C** means linearizability, **A** means every request to a non-failed node gets a non-error response, and **P** means the network may drop messages between nodes. Partitions are not optional in a real network, so the real choice is: when one happens, do nodes on the minority side reject requests (CP) or answer with possibly stale data (AP)?

CAP says nothing about latency, about partial failures, or about the time when there is no partition.`,
    },
    {
      heading: 'PACELC',
      body: `Abadi's framing: **if P**artition, choose **A** or **C**; **E**lse, choose **L**atency or **C**onsistency. A synchronous write to a quorum or a remote leader costs round trips on every request, even on a healthy network.

- PA/EL: Dynamo-style stores, Cassandra at low consistency levels.
- PC/EC: Spanner-like or single-leader systems with synchronous replication.
- Many systems are tunable per request.`,
    },
    {
      heading: 'The consistency ladder',
      body: `- **Linearizable**: every operation appears to happen at one instant between its call and return; reads see the latest completed write.
- **Sequential / causal**: everyone agrees on an order (or on cause-before-effect) but not on real time.
- **Session guarantees**: read-your-writes, monotonic reads, consistent prefix, scoped to one client.
- **Eventual**: if writes stop, all replicas converge. No bound on when, and no promise about what you read meanwhile.`,
    },
    {
      heading: 'Quorums',
      body: `With \`N\` replicas, write to \`W\` and read from \`R\`. If \`R + W > N\`, every read set overlaps every write set, so a read can see the latest acknowledged write. \`N=3, W=2, R=2\` is the classic choice.

Overlap alone is not linearizability: concurrent writes, sloppy quorums with hinted handoff, and failed partial writes can still produce stale or reordered reads. Systems add read repair, version vectors or a consensus protocol on top.`,
    },
    {
      heading: 'Living with eventual consistency',
      body: `- Converge with clear rules: last-writer-wins (loses data under concurrency), version vectors with app-level merge, or CRDTs (counters, sets) that merge automatically.
- Hide lag from the user who wrote: route their reads to the leader for a few seconds, or carry a "min version" token with the request.
- Use **anti-entropy** (Merkle-tree comparison) and **read repair** to fix replicas that missed writes.`,
    },
  ],
  tradeoffs: [
    'Strong consistency simplifies code but adds round-trip latency to every write and refuses service on the minority side of a partition.',
    'Eventual consistency keeps latency low and the system writable everywhere, but pushes conflict handling and stale-read bugs into the application.',
    'Session guarantees like read-your-writes often give users what they actually notice at a fraction of the cost of linearizability.',
    'Tunable quorums let you choose per operation, but misconfigured R and W silently remove the overlap you were relying on.',
  ],
  diagrams: [
    {
      kind: 'sequence',
      actors: ['Client EU', 'Replica EU', 'Replica US', 'Client US'],
      steps: [
        { from: 'Client EU', to: 'Replica EU', label: 'write status = "away"' },
        { from: 'Replica EU', to: 'Replica US', label: 'replicate (link down)', dashed: true },
        { from: 'Client US', to: 'Replica US', label: 'read status' },
        { from: 'Replica US', to: 'Client US', label: 'AP: "online" (stale)' },
        { from: 'Replica US', to: 'Client US', label: 'CP: error, no quorum', dashed: true },
        { from: 'Replica EU', to: 'Replica US', label: 'link heals: sync' },
        { from: 'Replica US', to: 'Replica US', label: 'converge to "away"' },
      ],
      caption: 'During the partition the US side must either answer with stale data or refuse; after healing, replicas converge.',
    },
    {
      kind: 'stack',
      layers: [
        { label: 'Linearizable', detail: 'Acts like one copy in real time; needs consensus or a single leader', tone: 'data' },
        { label: 'Causal', detail: 'A reply never appears before the message it answers', tone: 'service' },
        { label: 'Read-your-writes', detail: 'You always see your own updates; others may lag', tone: 'service' },
        { label: 'Monotonic reads', detail: 'Once you saw a value, you never see an older one', tone: 'infra' },
        { label: 'Eventual', detail: 'Replicas agree once writes stop; anything goes meanwhile', tone: 'note' },
      ],
      caption: 'Moving down the ladder buys latency and availability by weakening what a reader is promised.',
    },
  ],
  practice: [
    {
      q: 'Why is "CA" not a real option for a distributed database?',
      a: 'Networks do drop and delay messages, so partitions will happen. A system that is "CA" simply has no defined behaviour when they do; in practice it must pick C or A at that moment.',
    },
    {
      q: 'N = 5 replicas. Give an R and W that guarantee overlap and favour fast writes.',
      a: '`W = 2, R = 4` gives `R + W = 6 > 5`. Writes wait for two acks; reads pay by contacting four replicas.',
    },
    {
      q: 'A user edits their display name and immediately sees the old one. Which guarantee is missing, and how do you add it cheaply?',
      a: 'Read-your-writes. Route that user\'s reads to the leader for a short window after a write, or send the write\'s version with later reads and wait for or pick a replica at least that new.',
    },
    {
      q: 'Explain PACELC for a system that replicates synchronously across two regions 80 ms apart.',
      a: 'It is PC/EC: on a partition it stops accepting writes, and even when healthy each write pays about one 80 ms round trip to keep both regions consistent.',
    },
    {
      q: 'Why is last-writer-wins risky for a group chat\'s member list?',
      a: 'Two concurrent edits (one adds Alice, one adds Bob) are whole-value overwrites, so one addition is silently lost. A set CRDT or per-member add/remove records merges both.',
    },
  ],
  exercise:
    'Run three replicas of a small key-value store for user presence (or three Redis instances with a client-side quorum). Implement `put` with W and `get` with R, cut one replica off with a firewall rule, and record which settings still serve reads and which return stale values.',
  sources: [
    { source: 'ddia', at: 'Ch. 5, Replication; Ch. 9, Consistency and Consensus' },
    { source: 'capProof' },
    { source: 'pacelc' },
    { source: 'dynamo' },
  ],
}

export default lesson
