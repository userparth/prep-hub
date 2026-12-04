import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'load-and-chaos-testing',
  summary:
    '**Load testing** drives realistic traffic at a system to find its capacity, its latency curve and the component that breaks first. **Chaos testing** injects real faults (killed instances, network delay, a dead dependency) to check that the system degrades the way you designed it to. Both turn assumptions about scale and resilience into measured facts.',
  example: {
    title: 'How many WebSocket users can one node hold?',
    body: `You script 10k virtual users that each open a WebSocket, send one message every 20 s and receive fan-out. You ramp from 1k to 50k connections over 30 minutes against two chat nodes.

Results: p99 delivery stays under 150 ms until about 38k connections per node, then rises sharply as the event loop saturates CPU. Memory was never the limit. You set the autoscaling target at 25k connections per node, leaving headroom for a node loss.

A chaos run then kills one of the two nodes at peak. Clients reconnect with jitter in about 20 s, but Redis presence writes spike 40x during the reconnect storm, which you had not seen before.`,
  },
  internals: [
    {
      heading: 'Kinds of load tests',
      body: `- **Smoke**: tiny load, checks the script and environment work.
- **Load**: expected peak traffic for a sustained period; does it meet the SLO?
- **Stress**: keep ramping until something breaks; find the knee and the failure mode.
- **Spike**: jump from low to very high instantly (a viral push notification).
- **Soak**: normal load for hours; finds leaks, slow GC creep, full disks.`,
    },
    {
      heading: 'Open vs closed workload models',
      body: `A **closed** model has a fixed number of users who each wait for a reply before the next request. When the server slows, they send less, which hides the problem. An **open** model sends requests at a fixed arrival rate regardless of replies, like real internet traffic. Use an arrival-rate executor for request APIs, otherwise latency numbers look better than reality (coordinated omission).`,
    },
    {
      heading: 'Reading the results',
      body: `Plot throughput and p50/p99 latency against offered load. Throughput rises linearly, then flattens at capacity; latency stays flat, then climbs steeply near saturation (queueing theory: wait time grows like \`1/(1 - utilisation)\`). Record which resource saturated first: CPU, connections, DB locks, a thread pool. That is your bottleneck, and the number to plan around.`,
    },
    {
      heading: 'Making tests realistic',
      body: `Use production-like data sizes and key distributions (hot chats exist), warm caches as they would be, and real think times. Replace third-party dependencies such as the push provider with a **stub** that adds realistic latency, so you do not spam real devices. The load generator must not be the bottleneck: watch its CPU and run it from several machines.`,
    },
    {
      heading: 'Chaos experiments',
      body: `A chaos experiment is a controlled science experiment:

- Define **steady state** with a metric (messages delivered per second, p99).
- Form a hypothesis: "if one Kafka broker dies, delivery continues with p99 under 500 ms".
- Inject a real fault: kill a process, add 300 ms latency, drop packets, fill a disk, expire certificates.
- Limit the **blast radius** (one zone, 1% of traffic) and have an abort switch.
- Compare to steady state; any surprise is a bug to fix.

Start in staging, then move to production in small, monitored steps.`,
    },
  ],
  tradeoffs: [
    'Testing in production is the most realistic but risks real users; staging is safe but rarely matches production data, scale or traffic shape.',
    'Closed-model tools are easy to write but under-report latency under overload; open-model rates are more honest but can overwhelm the system quickly.',
    'Chaos experiments find unknown failure modes but cost engineering time and need good observability first, or you cannot tell what happened.',
    'Long soak tests catch leaks but tie up environments for hours.',
  ],
  diagrams: [
    {
      kind: 'flow',
      nodes: [
        { id: 'gen', label: 'Load generators', sub: 'k6, open arrival rate', col: 0, row: 1, tone: 'client' },
        { id: 'lb', label: 'Load balancer', col: 1, row: 1, tone: 'infra' },
        { id: 'ws', label: 'Chat nodes', sub: 'system under test', col: 2, row: 1, tone: 'service' },
        { id: 'redis', label: 'Redis presence', col: 3, row: 0, tone: 'data' },
        { id: 'push', label: 'Push stub', sub: 'fake APNs/FCM latency', col: 3, row: 2, tone: 'note' },
        { id: 'chaos', label: 'Fault injector', sub: 'kill node, add delay', col: 2, row: 3, tone: 'note' },
        { id: 'obs', label: 'Dashboards', sub: 'p99, throughput, CPU', col: 4, row: 1, tone: 'infra' },
      ],
      edges: [
        { from: 'gen', to: 'lb', label: 'ramp load' },
        { from: 'lb', to: 'ws' },
        { from: 'ws', to: 'redis' },
        { from: 'ws', to: 'push' },
        { from: 'chaos', to: 'ws', label: 'faults', dashed: true },
        { from: 'redis', to: 'obs', dashed: true },
        { from: 'push', to: 'obs', dashed: true },
      ],
      caption: 'Load and faults are applied to the system under test while external providers are stubbed and every tier reports to dashboards.',
    },
    {
      kind: 'sequence',
      actors: ['Engineer', 'Injector', 'Chat cluster', 'Metrics'],
      steps: [
        { from: 'Engineer', to: 'Metrics', label: 'Record steady state' },
        { from: 'Engineer', to: 'Engineer', label: 'Hypothesis: p99 < 500 ms' },
        { from: 'Engineer', to: 'Injector', label: 'Kill 1 node, 1 zone only' },
        { from: 'Injector', to: 'Chat cluster', label: 'SIGKILL chat-node-2' },
        { from: 'Chat cluster', to: 'Chat cluster', label: 'Clients reconnect with jitter' },
        { from: 'Chat cluster', to: 'Metrics', label: 'Latency, errors, reconnects' },
        { from: 'Metrics', to: 'Engineer', label: 'Compare to steady state' },
        { from: 'Engineer', to: 'Injector', label: 'Abort or end experiment' },
      ],
      caption: 'A chaos experiment starts and ends with the steady-state metric, and has an abort path.',
    },
  ],
  practice: [
    {
      q: 'Why can a closed-model load test make an overloaded system look healthy?',
      a: 'Each virtual user waits for a response before sending the next request, so when the server slows the offered load drops automatically. Requests that would have queued are never sent, and the measured latency misses that waiting time.',
    },
    {
      q: 'Your target is 20k messages/s at peak and one node handles 6k/s at the SLO. How many nodes do you run?',
      a: 'Four nodes cover 24k/s, but losing one leaves 18k/s, below peak. Run five (N+1), or more if you also want zone-loss headroom.',
    },
    {
      q: 'What should you define before running any chaos experiment?',
      a: 'A measurable steady state, a hypothesis about it, the blast radius, and an abort condition. Without those you cannot tell success from damage.',
    },
    {
      q: 'Latency is flat until 70% CPU and then explodes. Why?',
      a: 'Near saturation, requests queue behind each other and wait time grows non-linearly with utilisation. Plan capacity to run well below the knee, not at it.',
    },
    {
      q: 'Name three faults worth injecting in a chat system.',
      a: 'Killing a WebSocket node (reconnect storm), adding latency to the database or Redis (timeouts and retries), and making the push provider return errors (backlog and retry behaviour).',
    },
  ],
  exercise:
    'Write a k6 script that opens 5k WebSockets against your chat server and sends at a fixed arrival rate. Ramp until p99 delivery crosses 200 ms and note the bottleneck. Then kill one server mid-run and measure reconnect time and the spike in Redis or DB writes.',
  sources: [
    { source: 'k6Docs' },
    { source: 'chaosPrinciples' },
    { source: 'sre', at: 'Ch. 21, Handling Overload; Ch. 22, Addressing Cascading Failures' },
    { source: 'releaseIt', at: 'Ch. 4, Stability Antipatterns' },
  ],
}

export default lesson
