import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'requirements-slos-and-capacity-estimates',
  summary:
    'Before drawing boxes, pin down what the system must do (**functional requirements**), how well it must do it (**non-functional requirements** expressed as **SLOs**), and how big it is (**capacity estimates**). SLOs turn vague goals like "fast and reliable" into measurable targets with an error budget. Back-of-the-envelope math turns user counts into QPS, storage and bandwidth, which decides whether one database is enough or you need sharding.',
  example: {
    title: 'Sizing the chat service',
    body: `Assume 10M daily active users, each sending 40 messages a day, average message 200 bytes with metadata.

- Writes: 10M × 40 = 400M messages/day ÷ 86,400 s ≈ **4,600 msg/s** average; plan for a peak of about 3× → **~14k msg/s**.
- Fan-out: average group size 5 means about 5 deliveries per message → ~70k deliveries/s at peak.
- Storage: 400M × 200 B = 80 GB/day → ~29 TB/year before replication; ×3 replicas ≈ 90 TB/year.
- Connections: if 20% of DAU are online at peak, that is 2M concurrent WebSockets; at 50k sockets per server you need ~40 servers plus headroom.

SLO: 99.9% of messages delivered to online recipients within 500 ms, measured monthly.`,
  },
  internals: [
    {
      heading: 'Functional vs non-functional requirements',
      body: `Functional requirements are the features: send a message, see history, get a push notification when offline. Non-functional requirements are qualities: latency, availability, durability, consistency, cost, privacy.

Write both down and agree on what is **out of scope** (for example, no end-to-end encryption in v1). The non-functional list drives almost every architecture decision.`,
    },
    {
      heading: 'SLI, SLO, SLA',
      body: `- **SLI** (indicator): a measured ratio, such as good requests ÷ valid requests, or the share of requests under 300 ms.
- **SLO** (objective): the target for an SLI over a window, such as 99.9% over 30 days.
- **SLA** (agreement): a contract with consequences if missed. It should be looser than the internal SLO.

Measure SLIs as close to the user as you can (load balancer logs or client telemetry), and use percentiles, not averages: a p50 of 40 ms can hide a p99 of 2 s.`,
    },
    {
      heading: 'Error budgets',
      body: `An SLO of 99.9% means 0.1% of events may fail. Over 30 days that is about **43 minutes** of full downtime; 99.99% is about 4.3 minutes. The remaining budget is a shared signal: when it is healthy, ship faster; when it is nearly spent, slow releases and fix reliability. Alert on the **burn rate** (how fast the budget is being used) rather than on single errors.`,
    },
    {
      heading: 'Estimation toolkit',
      body: `Useful constants to memorise:

- 1 day ≈ 86,400 s ≈ 10^5 s; 1M requests/day ≈ 12 req/s.
- Main memory read ~100 ns; SSD random read ~100 µs; same-datacenter round trip ~0.5 ms; cross-continent round trip ~100–150 ms.
- Peak is usually 2–5× the daily average.

The method: users → actions per user → requests/s → bytes per request → storage and bandwidth → number of machines. Round aggressively; the goal is the order of magnitude.`,
    },
    {
      heading: 'From numbers to design decisions',
      body: `The estimate tells you which problems are real. 14k writes/s is within reach of a well-tuned single database primary only with care, so you plan for partitioning by conversation. 90 TB/year rules out keeping everything on one node and suggests tiering old messages to cheaper storage. 2M concurrent sockets means connection servers must be a separate, horizontally scaled tier.`,
    },
  ],
  tradeoffs: [
    'Each extra nine of availability costs roughly an order of magnitude more effort; pick the lowest SLO users will actually notice.',
    'Tight latency SLOs push you toward caches and denormalisation, which cost consistency and storage.',
    'Over-estimating capacity wastes money; under-estimating causes outages. Design to scale horizontally so the estimate can be wrong by 2–3×.',
    'An SLO that is never missed is too loose to guide decisions; one missed every month is too strict to be trusted.',
  ],
  diagrams: [
    {
      kind: 'flow',
      nodes: [
        { id: 'u', label: '10M DAU', sub: '40 msgs/user/day', col: 0, row: 1, tone: 'client' },
        { id: 'q', label: '~4.6k msg/s avg', sub: '×3 peak ≈ 14k/s', col: 1, row: 0, tone: 'service' },
        { id: 's', label: '80 GB/day', sub: '200 B per message', col: 1, row: 2, tone: 'data' },
        { id: 'f', label: '~70k deliveries/s', sub: 'fan-out 5 per message', col: 2, row: 0, tone: 'queue' },
        { id: 'r', label: '~90 TB/year', sub: '3 replicas', col: 2, row: 2, tone: 'data' },
        { id: 'd', label: 'Design choices', sub: 'shard, tier, scale out', col: 3, row: 1, tone: 'note' },
      ],
      edges: [
        { from: 'u', to: 'q', label: '÷ 86,400 s' },
        { from: 'u', to: 's', label: '× size' },
        { from: 'q', to: 'f', label: '× group size' },
        { from: 's', to: 'r', label: '× 365 × 3' },
        { from: 'f', to: 'd' },
        { from: 'r', to: 'd' },
      ],
      caption: 'A few multiplications turn user counts into throughput and storage, and those numbers pick the architecture.',
    },
    {
      kind: 'stack',
      layers: [
        { label: 'SLA', detail: 'External contract with penalties; looser than the SLO', tone: 'client' },
        { label: 'SLO', detail: 'Internal target, e.g. 99.9% of sends delivered < 500 ms over 30 days', tone: 'service' },
        { label: 'Error budget', detail: '0.1% of events may fail; spend it on releases, save it when low', tone: 'note' },
        { label: 'SLI', detail: 'Measured ratio: good events ÷ valid events, from LB logs or clients', tone: 'infra' },
      ],
      caption: 'Each layer is built on the one below: you cannot promise an SLA without measuring an SLI.',
    },
  ],
  practice: [
    {
      q: 'Why use p99 latency rather than average latency for an SLO?',
      a: 'Averages hide the slow tail, and users who make many requests hit the tail often. A p99 target bounds the experience of almost everyone, and the tail is usually where overload and GC pauses show first.',
    },
    {
      q: 'Your notification service needs 99.95% monthly availability. How much downtime is that?',
      a: '0.05% of 30 days (43,200 minutes) is about 21.6 minutes per month.',
    },
    {
      q: 'Estimate peak read QPS if each of 10M DAU opens the app 20 times a day and each open loads 3 conversations.',
      a: '10M × 20 × 3 = 600M reads/day ÷ ~10^5 s ≈ 6–7k reads/s average, so about 20k reads/s at a 3× peak.',
    },
    {
      q: 'Why should an internal SLO be stricter than the SLA?',
      a: 'It gives you a margin: you see and fix problems while you are still inside the contract, before penalties apply.',
    },
    {
      q: 'What is a burn-rate alert and why is it better than alerting on any error?',
      a: 'It fires when the error budget is being consumed faster than the window allows, for example 14× the sustainable rate over an hour. It ignores harmless blips and catches real incidents early.',
    },
  ],
  exercise:
    'Write a one-page sizing note for your chat project: DAU, messages per user, peak factor, message size, fan-out and online ratio. Derive msg/s, storage per year and concurrent sockets. Then define two SLIs (send success rate, delivery latency p99), add a `/metrics` counter for each, and compute the monthly error budget.',
  sources: [
    { source: 'sre', at: 'Ch. 4, Service Level Objectives; Ch. 3, Embracing Risk' },
    { source: 'srewb', at: 'Ch. 2, Implementing SLOs; Ch. 5, Alerting on SLOs' },
    { source: 'xu1', at: 'Ch. 2, Back-of-the-envelope estimation; Ch. 3, A framework for system design' },
    { source: 'ddia', at: 'Ch. 1, Reliable, Scalable, and Maintainable Applications' },
  ],
}

export default lesson
