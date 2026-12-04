import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'replication-leader-follower-multi-leader-leaderless',
  summary:
    'Replication keeps copies of the same data on several machines for fault tolerance, read scaling and lower latency near users. In **leader-follower** setups one node takes all writes and streams them to followers; **multi-leader** lets several nodes (often one per region) accept writes and sync with each other; **leaderless** systems write to and read from several replicas directly and use quorums. The central questions are always how much lag you accept and how write conflicts are resolved.',
  example: {
    title: 'Message store across two regions',
    body: `The chat messages database runs one leader in eu-west with two followers in the same region (one synchronous, one asynchronous) and one async follower in us-east.

- A user sends a message: the write goes to the leader, waits for the sync follower to confirm, then returns. Losing the leader loses nothing that was acknowledged.
- Conversation history reads go to followers. Lag is usually under 100 ms in-region and a few hundred ms cross-region.
- Right after sending, the sender's client reads its own conversation from the **leader** for 10 seconds (read-your-writes), so the message never "disappears" because a follower is behind.`,
  },
  internals: [
    {
      heading: 'Leader-follower and the replication log',
      body: `The leader writes every change to a log and ships it to followers, which apply it in the same order. The log can be **statement-based** (fragile with non-deterministic functions), **physical WAL shipping** (byte-level, ties replicas to the same version), or **logical / row-based** (per-row changes, also usable for change data capture). New followers start from a snapshot plus the log position it was taken at.`,
    },
    {
      heading: 'Sync vs async, and failover',
      body: `Synchronous replication waits for a follower before acknowledging, so an ack means two copies, but one slow follower stalls writes. Asynchronous is fast but can lose the last writes if the leader dies. A common compromise is **semi-synchronous**: one sync follower, the rest async.

Failover means detecting a dead leader (timeouts), promoting the most up-to-date follower and redirecting clients. Risks: lost async writes, and **split brain** if the old leader comes back still believing it leads. Fencing (epoch numbers, revoking its access) prevents that.`,
    },
    {
      heading: 'Replication lag anomalies',
      body: `- **Read-your-writes**: a user does not see their own update. Fix: read from the leader for recently written data, or track the log position and wait for a follower that has it.
- **Monotonic reads**: a user sees data, refreshes and it is gone (hit a more-lagged follower). Fix: pin each user to one replica.
- **Consistent prefix**: a reply shows before the message it answers. Fix: keep causally related writes on the same partition or carry ordering metadata.`,
    },
    {
      heading: 'Multi-leader',
      body: `Each region has a leader that accepts local writes and replicates to the others asynchronously. Writes are fast for users everywhere and a region can keep working while disconnected. The cost is **write conflicts**: two regions edit the same row concurrently. Options: avoid conflicts by routing each record to a home region, last-write-wins (simple, silently drops data), application merges, or CRDTs that merge deterministically.`,
    },
    {
      heading: 'Leaderless and quorums',
      body: `Dynamo-style stores send each write to all **n** replicas and succeed once **w** acknowledge; reads ask **r** replicas and take the newest version. If **w + r > n** the read set overlaps the write set, so a read normally sees the latest acknowledged write (typical: n=3, w=2, r=2). Stale replicas are repaired by **read repair** and background **anti-entropy** (Merkle tree comparison). With **sloppy quorums** and hinted handoff, writes land on stand-in nodes during failures, which keeps availability but weakens the overlap guarantee. Concurrent writes are detected with version vectors.`,
    },
  ],
  tradeoffs: [
    'Synchronous replication protects acknowledged data but couples write latency and availability to the slowest required replica.',
    'Async followers scale reads cheaply but expose lag anomalies the application must handle.',
    'Multi-leader gives low local write latency and regional independence, but conflict resolution is hard to get right; prefer a home region per record when possible.',
    'Leaderless quorums tolerate node failures without failover, but even w + r > n is not linearizable under concurrency and sloppy quorums.',
  ],
  diagrams: [
    {
      kind: 'sequence',
      actors: ['Client', 'Leader', 'Sync follower', 'Async follower'],
      steps: [
        { from: 'Client', to: 'Leader', label: 'INSERT message' },
        { from: 'Leader', to: 'Leader', label: 'append to WAL' },
        { from: 'Leader', to: 'Sync follower', label: 'ship log entry' },
        { from: 'Leader', to: 'Async follower', label: 'ship log entry', dashed: true },
        { from: 'Sync follower', to: 'Leader', label: 'ack (durable)' },
        { from: 'Leader', to: 'Client', label: 'OK' },
        { from: 'Async follower', to: 'Async follower', label: 'apply later (lag)' },
        { from: 'Client', to: 'Async follower', label: 'read may be stale' },
      ],
      caption: 'The client hears OK once two copies exist; the async follower may still be behind when someone reads it.',
    },
    {
      kind: 'flow',
      nodes: [
        { id: 'c', label: 'Coordinator', sub: 'n=3, w=2, r=2', col: 0, row: 1, tone: 'service' },
        { id: 'a', label: 'Replica A', sub: 'v2 (acked)', col: 2, row: 0, tone: 'data' },
        { id: 'b', label: 'Replica B', sub: 'v2 (acked)', col: 2, row: 1, tone: 'data' },
        { id: 'x', label: 'Replica C', sub: 'v1 (missed write)', col: 2, row: 2, tone: 'data' },
        { id: 'r', label: 'Read r=2', sub: 'B and C → picks v2', col: 4, row: 1, tone: 'client' },
      ],
      edges: [
        { from: 'c', to: 'a', label: 'write ok' },
        { from: 'c', to: 'b', label: 'write ok' },
        { from: 'c', to: 'x', label: 'timeout', dashed: true },
        { from: 'r', to: 'b' },
        { from: 'r', to: 'x', label: 'read repair', dashed: true },
      ],
      caption: 'With w + r > n every read set includes at least one replica that took the latest write.',
    },
  ],
  practice: [
    {
      q: 'Why does an asynchronous follower promoted after failover risk losing data?',
      a: 'It may not have received the last writes the old leader acknowledged. Those writes vanish, or conflict with new ones if the old leader returns, which is especially dangerous if other systems already acted on them.',
    },
    {
      q: 'With n=5, which (w, r) pairs guarantee read/write overlap? Pick one for a write-heavy workload.',
      a: 'Any pair with w + r > 5, such as (3,3), (4,2) or (2,4). For a write-heavy workload, w=2, r=4 keeps writes cheap at the cost of heavier reads.',
    },
    {
      q: 'A user edits their display name and the profile page still shows the old one. What anomaly is this and how do you fix it?',
      a: 'A read-your-writes violation from follower lag. Read the user\'s own profile from the leader for a short window after an edit, or make the read wait for the follower to reach the write\'s log position.',
    },
    {
      q: 'Why is last-write-wins a risky conflict policy for chat messages?',
      a: 'Clocks drift between regions, so the "last" write is arbitrary, and the losing write is silently discarded. Messages should be appended with unique ids instead of overwriting shared rows.',
    },
    {
      q: 'What is split brain and one way to prevent it?',
      a: 'Two nodes both believe they are leader and accept conflicting writes. Fencing tokens (a monotonically increasing epoch checked by storage) or a consensus system that grants a single lease prevent it.',
    },
  ],
  exercise:
    'Run Postgres with one primary and one streaming replica in Docker. Route chat history reads to the replica, add artificial lag (`recovery_min_apply_delay = 2s`), and reproduce the "my message disappeared" bug. Fix it by reading from the primary for 10 s after a user\'s own send, then try `synchronous_commit` settings and measure write latency.',
  sources: [
    { source: 'ddia', at: 'Ch. 5, Replication' },
    { source: 'dynamo' },
    { source: 'raft' },
    { source: 'sre', at: 'Ch. 23, Managing Critical State: Distributed Consensus for Reliability' },
  ],
}

export default lesson
