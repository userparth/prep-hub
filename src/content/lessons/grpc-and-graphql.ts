import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'grpc-and-graphql',
  summary:
    '**gRPC** is a contract-first RPC framework: services and messages are defined in Protocol Buffers, encoded in a compact binary format, and carried over HTTP/2 with built-in streaming. **GraphQL** is a query language for APIs: the client asks for exactly the fields it needs from a typed schema, usually through one endpoint. gRPC fits fast service-to-service calls; GraphQL fits flexible client-facing reads.',
  example: {
    title: 'Two APIs in the chat system',
    body: `Inside the backend, the chat API calls the presence service with gRPC:

\`\`\`
service Presence {
  rpc GetStatus(GetStatusRequest) returns (GetStatusReply);
  rpc Watch(WatchRequest) returns (stream PresenceEvent);
}
\`\`\`

The mobile app talks to a GraphQL layer. The conversation screen needs a chat title, the last 30 messages with sender name and avatar, and an unread count. One query fetches all of it, where REST would need three or four round trips or a custom endpoint.`,
  },
  internals: [
    {
      heading: 'Protocol Buffers on the wire',
      body: `Each field has a numeric **tag**. On the wire a field is \`(tag << 3 | wire_type)\` as a varint, then the value. Small integers take 1 byte, strings are length-prefixed, and field names are never sent. A message that is 120 bytes as JSON is often 30–50 bytes as protobuf, and parsing is much cheaper.

Compatibility rules come from the tags: never reuse or renumber a tag, add new fields with new tags, and readers skip tags they do not know.`,
    },
    {
      heading: 'gRPC over HTTP/2',
      body: `A call is an HTTP/2 request to \`/package.Service/Method\` with \`content-type: application/grpc\`. Each message is framed with a 1-byte compressed flag and a 4-byte length. The status comes back in **trailers** (\`grpc-status\`, \`grpc-message\`).

HTTP/2 multiplexes many calls on one TCP connection, which allows four call types: unary, server streaming, client streaming and bidirectional streaming. Deadlines propagate via the \`grpc-timeout\` header so downstream calls stop when the caller has given up.`,
    },
    {
      heading: 'gRPC operational notes',
      body: `Because connections are long-lived and multiplexed, an L4 balancer pins all calls from a client to one backend. Use L7 (Envoy) or client-side balancing to spread calls. Browsers cannot speak raw gRPC (no trailer access), so web clients need gRPC-Web through a proxy.`,
    },
    {
      heading: 'GraphQL execution',
      body: `The server holds a typed **schema** (types, fields, queries, mutations, subscriptions). A request is parsed, validated against the schema, then executed: each field has a **resolver** that returns its value, and resolvers run down the query tree.

The classic trap is **N+1**: fetching 30 messages, then calling the user service once per message for \`sender\`. A **DataLoader** batches all sender ids in one tick into a single \`getUsers([...])\` call and caches per request.`,
    },
    {
      heading: 'GraphQL protection and caching',
      body: `Clients control query shape, so a malicious nested query can be very expensive. Defend with depth and complexity limits, timeouts, and **persisted queries** (clients send a hash of a pre-approved query). Since most requests are \`POST /graphql\`, plain HTTP caches do not help; caching moves into the client (normalised by id) or into resolvers.`,
    },
  ],
  tradeoffs: [
    'gRPC is fast, strongly typed and streams well, but is not human-readable and needs proxies for browsers.',
    'GraphQL removes over-fetching and many round trips, but moves complexity to the server (N+1, cost limits, harder HTTP caching).',
    'Both give a schema that can generate clients, but schema changes still need compatibility discipline.',
    'REST stays simplest for public, cacheable, resource-style APIs; many systems use gRPC inside and REST or GraphQL at the edge.',
  ],
  diagrams: [
    {
      kind: 'flow',
      nodes: [
        { id: 'app', label: 'Mobile app', sub: 'one GraphQL query', col: 0, row: 1, tone: 'client' },
        { id: 'gql', label: 'GraphQL server', sub: 'resolvers + DataLoader', col: 1, row: 1, tone: 'infra' },
        { id: 'chat', label: 'Chat service', sub: 'gRPC unary', col: 2, row: 0, tone: 'service' },
        { id: 'user', label: 'User service', sub: 'batched getUsers', col: 2, row: 2, tone: 'service' },
        { id: 'pres', label: 'Presence service', sub: 'gRPC server stream', col: 3, row: 1, tone: 'service' },
        { id: 'db', label: 'Messages DB', col: 3, row: 0, tone: 'data' },
      ],
      edges: [
        { from: 'app', to: 'gql', label: 'POST /graphql' },
        { from: 'gql', to: 'chat', label: 'gRPC' },
        { from: 'gql', to: 'user', label: 'gRPC, 1 batch' },
        { from: 'chat', to: 'db' },
        { from: 'chat', to: 'pres', label: 'Watch stream' },
      ],
      caption: 'GraphQL shapes the response for the client at the edge, while services talk to each other over typed gRPC calls.',
    },
    {
      kind: 'sequence',
      actors: ['Client', 'Server'],
      steps: [
        { from: 'Client', to: 'Server', label: 'HEADERS :path /Presence/Watch' },
        { from: 'Client', to: 'Server', label: 'DATA [len][WatchRequest]' },
        { from: 'Server', to: 'Client', label: 'HEADERS 200, application/grpc' },
        { from: 'Server', to: 'Client', label: 'DATA PresenceEvent (online)' },
        { from: 'Server', to: 'Client', label: 'DATA PresenceEvent (away)' },
        { from: 'Server', to: 'Client', label: 'TRAILERS grpc-status: 0' },
      ],
      caption: 'A server-streaming gRPC call is one HTTP/2 stream: many length-prefixed messages, then status in trailers.',
    },
  ],
  practice: [
    {
      q: 'Why does renaming a protobuf field not break old clients, but changing its tag number does?',
      a: 'Only the tag is on the wire, never the name. Changing the tag means old readers see an unknown field and drop it, and may read a different field under the old tag.',
    },
    {
      q: 'You put gRPC services behind an L4 load balancer and one backend gets all the traffic. Why?',
      a: 'gRPC multiplexes all calls over a few long-lived HTTP/2 connections, and L4 balances per connection. Use an L7 proxy or client-side load balancing that picks a backend per call.',
    },
    {
      q: 'A GraphQL query lists 50 chats and each chat shows its last sender. How many user lookups happen naively, and how do you fix it?',
      a: 'Naively 1 query for chats plus 50 user lookups (N+1). A DataLoader collects the 50 ids during one tick and issues one batched call.',
    },
    {
      q: 'When would you choose GraphQL over REST for the mobile app?',
      a: 'When screens need data from several resources and different clients need different fields, so round trips and over-fetching hurt on mobile networks. Prefer REST when responses are cacheable and the API is public and simple.',
    },
  ],
  exercise:
    'Define `presence.proto` with a unary `GetStatus` and a server-streaming `Watch`, generate code, and call it from the chat API with a 200 ms deadline. Then add a small GraphQL endpoint for the conversation screen and log how many user lookups one query triggers before and after adding a DataLoader.',
  sources: [
    { source: 'grpcDocs' },
    { source: 'protobufEncoding' },
    { source: 'graphqlSpec' },
    { source: 'ddia', at: 'Ch. 4, Encoding and Evolution' },
    { source: 'msPatterns', at: 'Ch. 3, Interprocess communication; Ch. 8, External API patterns' },
  ],
}

export default lesson
