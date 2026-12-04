import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'raft-and-leader-election',
  summary:
    'Raft lets a small cluster (usually 3 or 5 nodes) agree on one ordered log of commands, so every node applies the same changes in the same order. It elects a single **leader** per **term**, the leader replicates log entries, and an entry is **committed** once a majority stores it. It stays correct through crashes and message loss and makes progress as long as a majority can talk.',
  example: {
    title: 'Who owns a conversation\'s sequence counter',
    body: `Your chat cluster needs exactly one process assigning message sequence numbers per shard. You keep the shard-to-owner map in etcd, which runs Raft on 3 nodes.

When the etcd leader's machine reboots, the two followers stop hearing heartbeats. After a randomized timeout (say 150–300 ms) one becomes a candidate for term 8, gets the other's vote, and becomes leader. Writes pause for well under a second, then resume. No acknowledged write is lost, because a node can only win if its log is at least as up to date as a majority's.`,
  },
  internals: [
    {
      heading: 'Roles and terms',
      body: `Each node is a **follower**, **candidate** or **leader**. Time is divided into **terms**, numbered upward; each term has at most one leader. Every RPC carries the sender's term. A node that sees a higher term updates its own and steps down to follower; a request with a stale term is rejected. Terms act as a logical clock that exposes stale leaders.`,
    },
    {
      heading: 'Leader election',
      body: `Followers expect periodic \`AppendEntries\` heartbeats. If none arrive within the **election timeout**, a follower increments its term, votes for itself and sends \`RequestVote\` to all.

- A node grants at most **one vote per term**, first come first served, and persists \`currentTerm\` and \`votedFor\` before replying.
- It refuses if the candidate's log is less up to date: compare the last entry's term, then log length.
- A candidate with votes from a majority becomes leader and starts heartbeats.
- Timeouts are randomized so split votes are rare; on a split, candidates time out and retry with a new term.`,
    },
    {
      heading: 'Log replication',
      body: `Clients send commands to the leader, which appends them to its log and sends \`AppendEntries(prevLogIndex, prevLogTerm, entries, leaderCommit)\`. A follower accepts only if it has an entry at \`prevLogIndex\` with term \`prevLogTerm\`; otherwise it rejects and the leader backs up \`nextIndex\` for it and retries, overwriting conflicting entries.

This consistency check gives the **Log Matching** property: if two logs have an entry with the same index and term, the logs are identical up to that point.`,
    },
    {
      heading: 'Commit index and safety',
      body: `The leader advances \`commitIndex\` to N once a majority has stored entry N **and** entry N is from the current term. Earlier-term entries become committed indirectly when a later current-term entry commits. This rule avoids a known case where an entry stored on a majority could still be overwritten.

Followers learn \`commitIndex\` from \`leaderCommit\` and apply entries in order to their state machine. The election restriction plus this rule give **Leader Completeness**: every committed entry is present in every future leader's log.`,
    },
    {
      heading: 'Failure modes in practice',
      body: `- **Majority required**: 3 nodes tolerate 1 failure, 5 tolerate 2. An even count adds cost without tolerance.
- **Old leader in a minority partition** keeps its role until it sees a higher term, but cannot commit anything. Reads served from it may be stale unless the leader confirms leadership first (read index or lease).
- **Disk latency** matters: votes and entries must be fsynced before replying.
- Logs grow forever, so state machines take **snapshots** and truncate the log.`,
    },
  ],
  tradeoffs: [
    'Raft gives a linearizable log that survives minority failures, but every write costs a round trip to a majority plus an fsync.',
    'More nodes tolerate more failures but slow commits, since the majority to wait for is larger; most systems stop at 5.',
    'A single leader keeps ordering simple but caps write throughput at what one node can handle; scale by running many Raft groups over shards.',
    'Short election timeouts speed up failover but cause needless elections on slow networks or long GC pauses.',
  ],
  diagrams: [
    {
      kind: 'sequence',
      actors: ['Node A', 'Node B', 'Node C'],
      steps: [
        { from: 'Node A', to: 'Node A', label: 'timeout: term 8, vote self' },
        { from: 'Node A', to: 'Node B', label: 'RequestVote(t8, last=7/41)' },
        { from: 'Node A', to: 'Node C', label: 'RequestVote(t8, last=7/41)' },
        { from: 'Node B', to: 'Node A', label: 'vote granted (t8)', dashed: true },
        { from: 'Node A', to: 'Node A', label: '2 of 3 votes: leader' },
        { from: 'Node A', to: 'Node B', label: 'AppendEntries(prev=41, [42])' },
        { from: 'Node A', to: 'Node C', label: 'AppendEntries(prev=41, [42])' },
        { from: 'Node B', to: 'Node A', label: 'success, matchIndex=42', dashed: true },
        { from: 'Node A', to: 'Node A', label: 'majority has 42: commit' },
      ],
      caption: 'One vote from a peer gives a 3-node majority; an entry commits as soon as a majority stores it, even if C is slow.',
    },
    {
      kind: 'stack',
      layers: [
        { label: 'Client command', detail: 'e.g. "shard 17 owner = chat-node-4" sent to the leader', tone: 'client' },
        { label: 'Leader log append', detail: 'entry {index 42, term 8, command}, fsynced', tone: 'service' },
        { label: 'Majority replicated', detail: 'AppendEntries consistency check on prevLogIndex / prevLogTerm', tone: 'infra' },
        { label: 'Committed', detail: 'commitIndex advances; current-term entry on a majority', tone: 'data' },
        { label: 'Applied', detail: 'each node applies entries in index order to its state machine', tone: 'data' },
      ],
      caption: 'An entry is safe to acknowledge once committed, not merely once appended on the leader.',
    },
  ],
  practice: [
    {
      q: 'Why are election timeouts randomized?',
      a: 'If all followers timed out together they would all become candidates, split the vote, and repeat. Randomizing makes one node usually time out first and win before others start.',
    },
    {
      q: 'A node with a shorter log asks for your vote in a higher term. Do you grant it?',
      a: 'You update to the higher term, but grant the vote only if the candidate\'s log is at least as up to date: its last term is higher, or equal with an index at least yours. A shorter log with the same last term is refused.',
    },
    {
      q: 'Why can a leader not mark an entry from an older term committed just because it is now on a majority?',
      a: 'A future leader from a different branch could still overwrite it. Raft only counts replicas for current-term entries; older ones become committed when a current-term entry after them commits.',
    },
    {
      q: 'How many nodes for a cluster that must survive 2 simultaneous failures? How many votes to win?',
      a: '5 nodes (2f + 1 with f = 2). A candidate needs 3 votes, counting its own.',
    },
    {
      q: 'An old leader is cut off in a minority partition. Can clients still read from it?',
      a: 'They can, but reads may be stale because a new leader may be committing writes elsewhere. Safe reads require the leader to confirm it still has a majority (read index) or hold a time-bounded lease.',
    },
  ],
  exercise:
    'Run a 3-node etcd cluster in Docker. Store your chat shard-owner map in it and use an etcd lease plus election API to pick one sequence-number owner per shard. Kill the leader container, measure how long writes pause, and check with `etcdctl endpoint status` which node holds the new term.',
  sources: [
    { source: 'raft', at: 'Sections 5.2 Leader election, 5.3 Log replication, 5.4 Safety' },
    { source: 'ddia', at: 'Ch. 9, Consistency and Consensus' },
    { source: 'sre', at: 'Ch. 23, Managing Critical State: Distributed Consensus for Reliability' },
  ],
}

export default lesson
