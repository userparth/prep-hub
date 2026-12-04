import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'architecture-styles-and-service-boundaries',
  summary:
    'An architecture style is the overall shape of a system: a **monolith** (one deployable), a **modular monolith** (one deployable with enforced internal boundaries), **microservices** (many independently deployed services), or **event-driven** designs where components react to published events. The hardest part is not the style but the **boundaries**: each service should own one business capability and its data, so most changes touch only one service.',
  example: {
    title: 'Splitting the chat system',
    body: `A sensible split for the chat project:

- **Gateway / connection service**: holds WebSockets, knows which user is on which socket. Stateless apart from live connections.
- **Messaging service**: accepts sends, assigns ids, stores messages, owns the \`messages\` and \`conversations\` tables.
- **Presence service**: online/offline and last-seen, kept in a fast in-memory store with TTLs.
- **Notification service**: consumes a \`message.created\` event and sends push or email to offline users.

Messaging never reads the presence store directly; it asks the presence API or reacts to events. If notification is down, chat still works and pushes catch up from the queue later.`,
  },
  internals: [
    {
      heading: 'Monolith and modular monolith',
      body: `A monolith is one codebase and one deployment. Calls are in-process, transactions are local, and debugging is simple. It struggles when many teams change it at once or when one part needs very different scaling.

A **modular monolith** keeps one deployment but enforces module boundaries (separate packages, no shared tables, explicit interfaces). It is often the best start: you learn the real boundaries before paying the network cost.`,
    },
    {
      heading: 'Microservices',
      body: `Each service is deployed, scaled and owned on its own, talks over the network (HTTP, gRPC, messaging), and owns a private database. Benefits: independent releases, fault isolation, per-service scaling and technology choice. Costs: network latency and partial failure on every call, no cross-service transactions (you use sagas instead), distributed tracing, more infrastructure.`,
    },
    {
      heading: 'Finding boundaries',
      body: `- **By business capability**: what the business does (messaging, presence, notifications, billing).
- **By subdomain / bounded context** (domain-driven design): a boundary inside which a word like "message" has one meaning.
- **Database per service**: if two services must write the same table, the boundary is probably wrong.
- Test a boundary by asking: does a typical feature change touch one service, or three in lockstep?`,
    },
    {
      heading: 'Coupling to watch for',
      body: `- **Distributed monolith**: services that must deploy together because they share schemas or call each other synchronously in long chains.
- **Chatty calls**: a request that needs ten network hops multiplies latency and failure odds (ten calls at 99.9% each give about 99% end to end).
- **Shared libraries with domain logic**: they recreate the coupling you tried to remove.`,
    },
    {
      heading: 'Synchronous vs event-driven communication',
      body: `Synchronous request/response is easy to reason about but couples availability: if the callee is down, so is the caller. Publishing events (\`message.created\`) through a broker decouples them in time; consumers can be slow or offline and catch up. The price is eventual consistency and harder debugging, so use events for side effects (notifications, search indexing) and keep the critical path short.`,
    },
  ],
  tradeoffs: [
    'Microservices buy team autonomy and isolated scaling at the cost of network failures, eventual consistency and operational load.',
    'Starting with a modular monolith delays the network cost until boundaries are proven; extracting a service later is easier when modules were already isolated.',
    'Events decouple availability but make the end-to-end flow harder to trace; add correlation ids from day one.',
    'Too fine a split (nano-services) creates chatty calls and a distributed monolith; too coarse a split recreates the monolith.',
  ],
  diagrams: [
    {
      kind: 'flow',
      nodes: [
        { id: 'c', label: 'Clients', sub: 'web, mobile', col: 0, row: 1, tone: 'client' },
        { id: 'g', label: 'Connection svc', sub: 'WebSockets', col: 1, row: 1, tone: 'service' },
        { id: 'm', label: 'Messaging svc', sub: 'owns messages DB', col: 2, row: 0, tone: 'service' },
        { id: 'p', label: 'Presence svc', sub: 'TTL in-memory store', col: 2, row: 2, tone: 'service' },
        { id: 'mdb', label: 'Messages DB', sub: 'private to messaging', col: 3, row: 0, tone: 'data' },
        { id: 'bus', label: 'Event broker', sub: 'message.created', col: 3, row: 1, tone: 'queue' },
        { id: 'n', label: 'Notification svc', sub: 'push, email', col: 4, row: 2, tone: 'service' },
      ],
      edges: [
        { from: 'c', to: 'g', both: true },
        { from: 'g', to: 'm', label: 'send' },
        { from: 'g', to: 'p', label: 'heartbeat' },
        { from: 'm', to: 'mdb' },
        { from: 'm', to: 'bus', label: 'publish' },
        { from: 'bus', to: 'n', label: 'consume', dashed: true },
      ],
      groups: [{ label: 'Synchronous path', nodes: ['g', 'm'] }],
      caption: 'Each service owns its data; notifications hang off an event, so they never slow down or break the send path.',
    },
    {
      kind: 'stack',
      layers: [
        { label: 'Monolith', detail: 'One deployable, shared DB; simplest to run, hardest to change with many teams', tone: 'service' },
        { label: 'Modular monolith', detail: 'One deployable, enforced modules and owned tables; boundaries without the network', tone: 'service' },
        { label: 'Microservices', detail: 'Independent deploys and DBs; isolation and autonomy, but partial failure everywhere', tone: 'infra' },
        { label: 'Event-driven', detail: 'Services react to published facts; loose coupling, eventual consistency', tone: 'queue' },
      ],
      caption: 'Moving down the stack trades simplicity for independence; pick the lowest rung your team size and scale require.',
    },
  ],
  practice: [
    {
      q: 'Why is "database per service" considered central to microservices?',
      a: 'A shared database lets services couple through tables, so a schema change forces coordinated releases. Owning data behind an API keeps the contract explicit and lets each service change its storage freely.',
    },
    {
      q: 'A request chains through 6 services, each 99.9% available. What is the end-to-end availability?',
      a: '0.999^6 ≈ 0.994, about 99.4%, which is roughly 4 hours of failure a month. Long synchronous chains erode availability quickly.',
    },
    {
      q: 'Should push notifications be sent synchronously inside the send-message request? Why or why not?',
      a: 'No. Push providers are slow and sometimes down; putting them on the send path ties chat latency and availability to them. Publish an event and let the notification service deliver asynchronously with retries.',
    },
    {
      q: 'What symptoms tell you that you built a distributed monolith?',
      a: 'Services must be deployed together, a single feature needs changes in many repos, services share tables or domain libraries, and one slow service stalls everything upstream.',
    },
    {
      q: 'When would you keep presence inside the connection service instead of making it separate?',
      a: 'At small scale or with one team, when presence is just "which sockets are open here". Split it out once other services need to query presence or it needs its own scaling and storage.',
    },
  ],
  exercise:
    'Organise your chat backend as a modular monolith with three modules (messaging, presence, notifications), each with its own tables and a single exported interface. Make notifications consume a `message.created` event from an in-process bus, then swap the bus for Redis Streams or Kafka without changing the messaging module.',
  sources: [
    { source: 'msPatterns', at: 'Ch. 2, Decomposition strategies; Ch. 3, Interprocess communication' },
    { source: 'buildingMs' },
    { source: 'fsa' },
    { source: 'xu1', at: 'Ch. 12, Chat system' },
  ],
}

export default lesson
