import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'rest-and-websockets',
  summary:
    '**REST** models an API as resources addressed by URLs and manipulated with standard HTTP methods; each request is self-contained, which makes it cacheable and easy to scale. **WebSockets** upgrade one HTTP connection into a long-lived, full-duplex channel so the server can push data the moment it exists. A chat system usually needs both: REST for history, profiles and sends that must be acknowledged, WebSockets for live delivery.',
  example: {
    title: 'Which channel carries what in the chat app',
    body: `- \`GET /conversations/42/messages?before=msg_9001&limit=50\` loads history; responses can carry an \`ETag\` and be cached.
- \`POST /conversations/42/messages\` with an \`Idempotency-Key\` header sends a message; a retry after a timeout does not create a duplicate.
- \`wss://chat.example.com/ws\` stays open; the server pushes \`{"type":"message","conv":42,"id":"msg_9002",...}\` to every online member, plus typing indicators and presence.

On reconnect, the client calls the REST history endpoint with its last seen id to fill any gap, then resumes the socket stream.`,
  },
  internals: [
    {
      heading: 'REST constraints that matter in practice',
      body: `Fielding's style asks for client-server separation, **statelessness** (each request carries everything needed, such as the auth token), **cacheability**, a **uniform interface** (resources + standard methods), and layering (proxies and gateways can sit in between). Statelessness is what lets any server behind the load balancer handle any request.`,
    },
    {
      heading: 'HTTP method semantics',
      body: `- \`GET\`, \`HEAD\`: safe (no side effects) and idempotent.
- \`PUT\`, \`DELETE\`: idempotent; repeating them leaves the same state.
- \`POST\`: neither; use an idempotency key to make retries safe.
- \`PATCH\`: partial update, not idempotent by definition.

Status codes carry meaning: \`201\` created, \`304\` not modified, \`409\` conflict, \`429\` too many requests, \`503\` try later. Use cursor pagination (\`before=<id>\`) for timelines; offset pagination gets slow and skips rows when new data arrives.`,
    },
    {
      heading: 'The WebSocket handshake and framing',
      body: `The client sends an HTTP/1.1 \`GET\` with \`Upgrade: websocket\`, \`Connection: Upgrade\` and a random \`Sec-WebSocket-Key\`. The server replies \`101 Switching Protocols\` with \`Sec-WebSocket-Accept\`, a hash of the key plus a fixed GUID, proving it understood the request. From then on both sides send **frames**: text, binary, ping, pong and close. Client-to-server frames are masked so caching proxies cannot be tricked into storing them.`,
    },
    {
      heading: 'Keeping sockets alive and routable',
      body: `Idle TCP connections get dropped by NATs and load balancers (often after 60 s), so send a ping or app-level heartbeat every 20–30 s. A missed heartbeat marks the user offline. Because a socket lives on one server, you need a **connection registry** (user id → server id, often in Redis) so other services can route a message to the right connection server, typically via pub/sub.`,
    },
    {
      heading: 'Delivery guarantees over a socket',
      body: `A socket gives ordered delivery only while it is up. When it drops, in-flight messages may be lost, so treat the socket as a fast path and the database as the source of truth. Give messages monotonically increasing ids per conversation, have clients ack the highest id they have seen, and on reconnect fetch everything after that id over REST.`,
    },
    {
      heading: 'Alternatives',
      body: `**Long polling** holds a request open until data arrives; it works everywhere but costs a request per message. **Server-Sent Events** give server-to-client streaming over plain HTTP with automatic reconnect, good for notifications that only flow one way. WebSockets win when both sides send frequently, as in chat with typing indicators.`,
    },
  ],
  tradeoffs: [
    'REST is cacheable, stateless and easy to scale, but the server cannot push; polling wastes requests and adds latency.',
    'WebSockets give low-latency push in both directions, but each connection pins memory on one server and complicates deploys and balancing.',
    'Sending messages over the socket saves a round trip, but REST POST gives clearer status codes, idempotency and retries; many apps send via REST and receive via socket.',
    'SSE is simpler than WebSockets for one-way updates but is text-only and limited in older HTTP/1.1 browsers by per-host connection caps.',
  ],
  diagrams: [
    {
      kind: 'sequence',
      actors: ['Client', 'Gateway', 'WS server', 'Registry'],
      steps: [
        { from: 'Client', to: 'Gateway', label: 'GET /ws Upgrade: websocket' },
        { from: 'Gateway', to: 'WS server', label: 'forward (JWT checked)' },
        { from: 'WS server', to: 'Client', label: '101 Switching Protocols' },
        { from: 'WS server', to: 'Registry', label: 'SET user:7 -> ws-3, TTL 60s' },
        { from: 'Client', to: 'WS server', label: 'ping every 25s', dashed: true },
        { from: 'WS server', to: 'Client', label: 'push message frame' },
        { from: 'Client', to: 'WS server', label: 'ack last id msg_9002' },
        { from: 'Client', to: 'Gateway', label: 'reconnect: GET ?after=msg_9002' },
      ],
      caption: 'The socket starts as an ordinary HTTP request; acks and resume-by-id make it safe to lose.',
    },
  ],
  practice: [
    {
      q: 'Why is POST not idempotent, and how do you make "send message" safe to retry?',
      a: 'Each POST may create a new resource, so a retry after a lost response can duplicate the message. The client sends a unique Idempotency-Key (or client-generated message id); the server stores it with the result and returns the stored result on a repeat.',
    },
    {
      q: 'What does the Sec-WebSocket-Accept header prove?',
      a: 'That the server actually speaks WebSocket and processed this specific handshake: it is derived from the client key and a fixed GUID, so a plain HTTP server or cache cannot produce it by accident.',
    },
    {
      q: '2M users are online, each with a socket at ~20 KB of memory per connection. How much memory do the socket servers need?',
      a: '2M × 20 KB = 40 GB in total, so for example 20 servers with 2 GB each for connection state, plus headroom for buffers and spikes.',
    },
    {
      q: 'Why use cursor pagination rather than offset for message history?',
      a: 'Offset scans and discards rows, getting slower deeper into history, and shifts when new messages arrive, causing duplicates or gaps. A cursor on an indexed id seeks directly and is stable.',
    },
    {
      q: 'When would you pick Server-Sent Events over WebSockets?',
      a: 'When updates flow only from server to client, such as a notification feed or a live score, and you want plain HTTP semantics, proxy friendliness and built-in reconnect.',
    },
  ],
  exercise:
    'Add a WebSocket endpoint to your chat server that authenticates with a JWT, sends a ping every 25 s, and closes sockets that miss two pongs. Store user→server in Redis with a TTL refreshed by heartbeats. Then kill the socket mid-conversation and implement resume: the client reconnects and fetches `GET /conversations/:id/messages?after=<lastId>`.',
  sources: [
    { source: 'rfc6455', at: 'Section 1.3, Opening Handshake; Section 5, Data Framing' },
    { source: 'rfc9110', at: 'Section 9, Methods' },
    { source: 'fielding', at: 'Ch. 5, Representational State Transfer (REST)' },
    { source: 'sseSpec' },
    { source: 'xu1', at: 'Ch. 12, Chat system' },
  ],
}

export default lesson
