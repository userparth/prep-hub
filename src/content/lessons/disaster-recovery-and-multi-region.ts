import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'disaster-recovery-and-multi-region',
  summary:
    'Disaster recovery (DR) is the plan for keeping a service alive when a whole zone or region is lost. Two numbers drive every choice: **RPO**, how much recent data you can afford to lose, and **RTO**, how long you can afford to be down. The four classic strategies (backup-restore, pilot light, warm standby, multi-site active-active) trade money and complexity for smaller RPO and RTO.',
  example: {
    title: 'Chat service loses its primary region',
    body: `The chat app runs in \`eu-west\`. Messages live in Postgres with async replication to \`eu-central\`; the notification queue is Kafka, mirrored to the second region.

- Target: RPO ≤ 1 minute, RTO ≤ 15 minutes (warm standby).
- In \`eu-central\` a scaled-down copy of the API and WebSocket servers is always running against the replica.
- When \`eu-west\` fails health checks for 3 minutes, on-call promotes the replica, scales the standby up and switches DNS (low TTL) to the second region.
- Messages written in the last few seconds before the failure may be missing: that is the RPO you accepted by choosing async replication.`,
  },
  internals: [
    {
      heading: 'RPO and RTO',
      body: `**RPO (Recovery Point Objective)** is measured backwards from the disaster: the age of the newest data you can still recover. Nightly backups mean an RPO of up to 24 hours; async replication means seconds; synchronous replication means zero.

**RTO (Recovery Time Objective)** is measured forwards: time from the outage until users are served again. It includes detection, the decision to fail over, promotion, scaling and DNS or routing changes. Teams often forget detection and the human decision, which are usually the biggest parts.`,
    },
    {
      heading: 'The four strategies',
      body: `- **Backup and restore**: copy data (snapshots, backups) to another region. On disaster, rebuild infrastructure from code and restore. Cheapest; RPO hours, RTO hours.
- **Pilot light**: data is continuously replicated and the core data stores run in the second region, but app servers are off or not provisioned. Turn them on during failover. RPO minutes or less, RTO tens of minutes.
- **Warm standby**: a smaller but fully working copy runs all the time and can take some traffic. Scale it up on failover. RTO minutes.
- **Multi-site active-active**: every region serves real traffic. Losing one just shifts load. RTO near zero; RPO near zero only if writes are replicated synchronously or conflicts are resolved.`,
    },
    {
      heading: 'Replication choices set the RPO',
      body: `Async replication between regions keeps write latency low but loses the unreplicated tail on failure. Sync replication across regions adds a cross-region round trip (often 10–100 ms) to every write. Active-active with writes in both regions needs a conflict story: single-writer per key (home region per user or per conversation), last-write-wins, or CRDT-style merges.`,
    },
    {
      heading: 'Failover mechanics',
      body: `Traffic moves with DNS failover (health-checked records, short TTLs, but clients may cache longer), global anycast load balancers, or client-side region lists. The data tier needs a single, fenced promotion so the old primary cannot keep accepting writes when it comes back (split brain). Automating the decision is risky; many teams automate the steps but keep a human trigger.`,
    },
    {
      heading: 'Testing the plan',
      body: `A DR plan that has never been exercised is a guess. Run regular failover drills (game days), restore backups into a scratch environment and verify the data, and measure the real RTO and RPO each time. Treat infrastructure as code so the second region can be recreated from scratch.`,
    },
  ],
  tradeoffs: [
    'Lower RPO and RTO cost more: active-active can roughly double infrastructure spend and adds data-consistency work.',
    'Sync cross-region replication gives RPO zero but adds latency to every write and can block writes when the link is down.',
    'Automatic failover reduces RTO but risks flapping and split brain on a false alarm; manual failover is slower but safer.',
    'Backups protect against corruption and bad deploys, which replication faithfully copies; you need both.',
  ],
  diagrams: [
    {
      kind: 'stack',
      layers: [
        { label: 'Multi-site active-active', detail: 'All regions serve traffic. RTO ~0, RPO ~0 to seconds. Highest cost.', tone: 'service' },
        { label: 'Warm standby', detail: 'Scaled-down full copy always running. RTO minutes, RPO seconds.', tone: 'service' },
        { label: 'Pilot light', detail: 'Data replicated, app tier off until needed. RTO tens of minutes.', tone: 'infra' },
        { label: 'Backup and restore', detail: 'Snapshots copied off-region, rebuild on disaster. RTO/RPO hours.', tone: 'data' },
      ],
      caption: 'Moving up the stack buys shorter recovery time and less data loss at a higher running cost.',
    },
    {
      kind: 'sequence',
      actors: ['Health check', 'On-call', 'Replica DB', 'DNS', 'Clients'],
      steps: [
        { from: 'Health check', to: 'On-call', label: 'Primary region failing 3 min' },
        { from: 'On-call', to: 'Replica DB', label: 'Fence old primary, promote' },
        { from: 'Replica DB', to: 'On-call', label: 'Writable at last replicated LSN', dashed: true },
        { from: 'On-call', to: 'On-call', label: 'Scale standby app tier up' },
        { from: 'On-call', to: 'DNS', label: 'Point record to second region' },
        { from: 'Clients', to: 'DNS', label: 'Resolve after TTL expires' },
        { from: 'DNS', to: 'Clients', label: 'Second region address', dashed: true },
      ],
      caption: 'RTO is the sum of every step here, including detection and the human decision, not just the DNS switch.',
    },
  ],
  practice: [
    {
      q: 'Explain the difference between RPO and RTO with one example each.',
      a: 'RPO is how much data you may lose: with hourly backups you can lose up to an hour of messages. RTO is how long you may be down: if restoring and redeploying takes 2 hours, RTO is at least 2 hours.',
    },
    {
      q: 'Why does async replication to a second region not give RPO zero?',
      a: 'The primary acknowledges writes before the replica has them. If the region dies, the writes still in flight or in the replication lag are lost, so RPO equals the lag at the moment of failure.',
    },
    {
      q: 'Your chat app needs RTO under 5 minutes but has a small budget. Which strategy, and what must be automated?',
      a: 'Warm standby: a small copy already runs, so only scaling and routing are needed. Automate detection, DB promotion and the DNS or load balancer switch, and keep DNS TTLs short.',
    },
    {
      q: 'Why do you still need backups if you replicate across regions?',
      a: 'Replication copies mistakes too: a bad migration or accidental delete reaches the replica in seconds. Point-in-time backups let you recover to before the mistake.',
    },
    {
      q: 'In active-active chat, how would you avoid write conflicts on a conversation?',
      a: 'Give each conversation a home region that owns its writes and route writes there; other regions serve reads from replicas. Messages are append-only with unique ids, which also makes merges simple.',
    },
  ],
  exercise:
    'Run two Postgres instances with streaming replication (one primary, one replica) in Docker. Point the chat API at the primary, write messages in a loop, then kill the primary. Promote the replica, repoint the API, and measure your actual RTO and how many messages were lost (RPO). Write both numbers down.',
  sources: [
    { source: 'awsDr' },
    { source: 'ddia', at: 'Ch. 5, Replication' },
    { source: 'sre', at: 'Ch. 26, Data Integrity' },
    { source: 'chaosPrinciples' },
  ],
}

export default lesson
