import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'load-balancer-l4-vs-l7-and-api-gateway',
  summary:
    'A load balancer spreads incoming traffic across a pool of identical servers so no single one is overloaded and a dead one can be skipped. **L4** balancers route by IP and port without reading the request; **L7** balancers read HTTP (path, headers, cookies) and can route smarter. An **API gateway** is an L7 entry point that also handles cross-cutting concerns: auth, rate limits, request shaping.',
  example: {
    title: 'Chat app behind one public address',
    body: `Clients connect to \`chat.example.com\`. DNS resolves to an L4 balancer, which spreads TCP connections across three gateway instances. The gateway checks the JWT, then routes by path:

- \`/api/messages\` → Chat API pool (round robin)
- \`/ws\` → WebSocket servers (least connections, because sockets live for hours)
- \`/api/notify\` → Notification service

When one Chat API instance fails its health check (\`GET /healthz\` stops returning 200), the gateway stops sending it traffic within a few seconds. Users never notice.`,
  },
  internals: [
    {
      heading: 'L4 vs L7: what the balancer can see',
      body: `An **L4** balancer works on TCP/UDP. It picks a backend when the connection opens and forwards packets (or splices the stream). It is fast and protocol-agnostic, but every request on that connection goes to the same backend.

An **L7** balancer terminates the connection, parses each HTTP request, and opens its own connections to backends. It can route per request, retry, rewrite headers and terminate TLS. The price is more CPU and one more hop that must understand the protocol.`,
    },
    {
      heading: 'Balancing algorithms',
      body: `- **Round robin**: next server in turn. Good when requests cost about the same.
- **Weighted round robin**: bigger machines get more turns.
- **Least connections / least outstanding requests**: best for long or uneven requests, such as WebSockets.
- **Consistent hashing on a key** (user id, session): the same client keeps landing on the same server, useful for caches and sticky sessions.
- **Power of two choices**: pick two servers at random and send to the less loaded one. Cheap and close to optimal.`,
    },
    {
      heading: 'Health checks and draining',
      body: `**Active** checks call an endpoint such as \`/healthz\` every few seconds. **Passive** checks watch real traffic for errors and timeouts (outlier detection). A server being deployed is first **drained**: no new requests, existing ones finish, then it is removed.`,
    },
    {
      heading: 'What an API gateway adds',
      body: `The gateway is the single front door for many services. Typical duties: TLS termination, authentication (validate the token once), rate limiting per client, request routing and version mapping, response aggregation ("backend for frontend"), and access logs with a request id for tracing.`,
    },
    {
      heading: 'Avoiding a single point of failure',
      body: `The balancer itself must be redundant: run at least two, behind DNS with several records, an anycast address, or a floating virtual IP (active-passive with a heartbeat). Managed cloud balancers do this for you.`,
    },
  ],
  tradeoffs: [
    'L4 is faster and simpler but cannot route by path or header; L7 is smarter but costs CPU and adds latency.',
    'Sticky sessions keep state on one server but make scaling and failover uneven. Prefer stateless servers with state in a shared store.',
    'A gateway centralises auth and limits, but it can grow into a bottleneck or a "god service" that every team must change.',
    'Long-lived WebSocket connections do not rebalance on their own when you add servers; plan for gradual reconnects.',
  ],
  diagrams: [
    {
      kind: 'flow',
      nodes: [
        { id: 'c', label: 'Clients', sub: 'web, mobile', col: 0, row: 1, tone: 'client' },
        { id: 'l4', label: 'L4 balancer', sub: 'TCP, by IP:port', col: 1, row: 1, tone: 'infra' },
        { id: 'g1', label: 'API gateway', sub: 'L7: TLS, auth, limits', col: 2, row: 0, tone: 'infra' },
        { id: 'g2', label: 'API gateway', sub: 'L7: TLS, auth, limits', col: 2, row: 2, tone: 'infra' },
        { id: 'api', label: 'Chat API', sub: 'round robin', col: 3, row: 0, tone: 'service' },
        { id: 'ws', label: 'WebSocket servers', sub: 'least connections', col: 3, row: 1, tone: 'service' },
        { id: 'nt', label: 'Notification svc', sub: '/api/notify', col: 3, row: 2, tone: 'service' },
      ],
      edges: [
        { from: 'c', to: 'l4', label: 'TCP' },
        { from: 'l4', to: 'g1' },
        { from: 'l4', to: 'g2' },
        { from: 'g1', to: 'api', label: '/api/messages' },
        { from: 'g1', to: 'ws', label: '/ws' },
        { from: 'g2', to: 'nt', label: '/api/notify' },
      ],
      groups: [{ label: 'Gateway pool (any instance can serve any request)', nodes: ['g1', 'g2'] }],
      caption: 'An L4 balancer spreads connections across gateways; each L7 gateway routes per request by path.',
    },
    {
      kind: 'stack',
      layers: [
        { label: 'L7 · Application', detail: 'HTTP method, path, headers, cookies, body → route per request', tone: 'service' },
        { label: 'L6–L5 · TLS / session', detail: 'TLS is terminated here when the balancer must read HTTP', tone: 'infra' },
        { label: 'L4 · Transport', detail: 'TCP/UDP, source and destination IP:port → route per connection', tone: 'infra' },
        { label: 'L3 · Network', detail: 'IP packets; anycast and ECMP spread traffic before any balancer', tone: 'data' },
      ],
      caption: 'The higher the layer a balancer reads, the smarter its routing and the more work per request.',
    },
  ],
  practice: [
    {
      q: 'Your WebSocket servers are unevenly loaded after a deploy even though the balancer uses round robin. Why, and what would you change?',
      a: 'Round robin balances new connections, not load. WebSockets live for hours, so servers that were up longest hold more sockets and new servers stay idle. Use least-connections, and spread reconnects over time (for example, ask clients to reconnect with jitter) so load evens out.',
    },
    {
      q: 'When is an L4 balancer the better choice than L7?',
      a: 'When you do not need to read the request: non-HTTP protocols, very high throughput or low latency, or when TLS must pass through to the backend untouched. It is also a common first tier in front of an L7 tier.',
    },
    {
      q: 'Name four things an API gateway usually does besides routing.',
      a: 'TLS termination, authentication/token validation, rate limiting, request/response transformation or aggregation, access logging with request ids, and API version mapping.',
    },
    {
      q: 'How do you stop the load balancer itself from being a single point of failure?',
      a: 'Run more than one: an active-passive pair sharing a virtual IP with a heartbeat, several instances behind DNS or anycast, or a managed cloud balancer that is redundant across zones.',
    },
  ],
  exercise:
    'Put two instances of the chat API behind Nginx or HAProxy on your machine. Add a `/healthz` endpoint, kill one instance, and watch the balancer stop sending it traffic. Then switch the WebSocket route to least-connections and compare.',
  sources: [
    { source: 'xu1', at: 'Ch. 1, Scale from zero to millions of users (load balancer section)' },
    { source: 'envoyLb' },
    { source: 'msPatterns', at: 'Ch. 8, External API patterns (API gateway)' },
    { source: 'sre', at: 'Ch. 19, Load Balancing at the Frontend; Ch. 20, Load Balancing in the Datacenter' },
  ],
}

export default lesson
