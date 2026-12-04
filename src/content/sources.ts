export interface Source {
  title: string
  by: string
  year: number
  kind: 'book' | 'paper' | 'docs' | 'article' | 'spec'
  url?: string
}

export const SOURCES = {
  ddia: { title: 'Designing Data-Intensive Applications', by: 'Martin Kleppmann', year: 2017, kind: 'book', url: 'https://dataintensive.net/' },
  xu1: { title: "System Design Interview – An Insider's Guide, Vol. 1", by: 'Alex Xu', year: 2020, kind: 'book' },
  xu2: { title: "System Design Interview – An Insider's Guide, Vol. 2", by: 'Alex Xu, Sahn Lam', year: 2022, kind: 'book' },
  sre: { title: 'Site Reliability Engineering', by: 'Beyer, Jones, Petoff, Murphy (eds.)', year: 2016, kind: 'book', url: 'https://sre.google/sre-book/table-of-contents/' },
  srewb: { title: 'The Site Reliability Workbook', by: 'Beyer, Murphy, Rensin, Kawahara, Thorne (eds.)', year: 2018, kind: 'book', url: 'https://sre.google/workbook/table-of-contents/' },
  releaseIt: { title: 'Release It! (2nd ed.)', by: 'Michael T. Nygard', year: 2018, kind: 'book' },
  buildingMs: { title: 'Building Microservices (2nd ed.)', by: 'Sam Newman', year: 2021, kind: 'book' },
  msPatterns: { title: 'Microservices Patterns', by: 'Chris Richardson', year: 2018, kind: 'book', url: 'https://microservices.io/patterns/' },
  fsa: { title: 'Fundamentals of Software Architecture', by: 'Mark Richards, Neal Ford', year: 2020, kind: 'book' },
  streamingSys: { title: 'Streaming Systems', by: 'Tyler Akidau, Slava Chernyak, Reuven Lax', year: 2018, kind: 'book' },
  contDelivery: { title: 'Continuous Delivery', by: 'Jez Humble, David Farley', year: 2010, kind: 'book' },
  useTheIndex: { title: 'Use The Index, Luke', by: 'Markus Winand', year: 2011, kind: 'book', url: 'https://use-the-index-luke.com/' },

  raft: { title: 'In Search of an Understandable Consensus Algorithm (Raft)', by: 'Diego Ongaro, John Ousterhout', year: 2014, kind: 'paper', url: 'https://raft.github.io/raft.pdf' },
  dynamo: { title: "Dynamo: Amazon's Highly Available Key-value Store", by: 'DeCandia et al.', year: 2007, kind: 'paper' },
  karger: { title: 'Consistent Hashing and Random Trees', by: 'Karger et al.', year: 1997, kind: 'paper' },
  kafkaPaper: { title: 'Kafka: a Distributed Messaging System for Log Processing', by: 'Kreps, Narkhede, Rao', year: 2011, kind: 'paper' },
  hll: { title: 'HyperLogLog: the analysis of a near-optimal cardinality estimation algorithm', by: 'Flajolet, Fusy, Gandouet, Meunier', year: 2007, kind: 'paper' },
  bloom: { title: 'Space/Time Trade-offs in Hash Coding with Allowable Errors', by: 'Burton H. Bloom', year: 1970, kind: 'paper' },
  capProof: { title: "Brewer's Conjecture and the Feasibility of Consistent, Available, Partition-Tolerant Web Services", by: 'Seth Gilbert, Nancy Lynch', year: 2002, kind: 'paper' },
  pacelc: { title: 'Consistency Tradeoffs in Modern Distributed Database System Design', by: 'Daniel Abadi', year: 2012, kind: 'paper' },
  sagas: { title: 'Sagas', by: 'Hector Garcia-Molina, Kenneth Salem', year: 1987, kind: 'paper' },
  dapper: { title: 'Dapper, a Large-Scale Distributed Systems Tracing Infrastructure', by: 'Sigelman et al.', year: 2010, kind: 'paper' },
  fielding: { title: 'Architectural Styles and the Design of Network-based Software Architectures', by: 'Roy T. Fielding', year: 2000, kind: 'paper', url: 'https://ics.uci.edu/~fielding/pubs/dissertation/top.htm' },

  rfc6455: { title: 'RFC 6455: The WebSocket Protocol', by: 'IETF', year: 2011, kind: 'spec', url: 'https://www.rfc-editor.org/rfc/rfc6455' },
  rfc9110: { title: 'RFC 9110: HTTP Semantics', by: 'IETF', year: 2022, kind: 'spec', url: 'https://www.rfc-editor.org/rfc/rfc9110' },
  rfc6749: { title: 'RFC 6749: The OAuth 2.0 Authorization Framework', by: 'IETF', year: 2012, kind: 'spec', url: 'https://www.rfc-editor.org/rfc/rfc6749' },
  rfc7636: { title: 'RFC 7636: Proof Key for Code Exchange by OAuth Public Clients (PKCE)', by: 'IETF', year: 2015, kind: 'spec', url: 'https://www.rfc-editor.org/rfc/rfc7636' },
  rfc9700: { title: 'RFC 9700: Best Current Practice for OAuth 2.0 Security', by: 'IETF', year: 2025, kind: 'spec', url: 'https://www.rfc-editor.org/rfc/rfc9700' },
  rfc8594: { title: 'RFC 8594: The Sunset HTTP Header Field', by: 'IETF', year: 2019, kind: 'spec', url: 'https://www.rfc-editor.org/rfc/rfc8594' },
  rfc9745: { title: 'RFC 9745: The Deprecation HTTP Response Header Field', by: 'IETF', year: 2025, kind: 'spec', url: 'https://www.rfc-editor.org/rfc/rfc9745' },
  rfc9562: { title: 'RFC 9562: Universally Unique IDentifiers (UUIDs)', by: 'IETF', year: 2024, kind: 'spec', url: 'https://www.rfc-editor.org/rfc/rfc9562' },
  traceContext: { title: 'Trace Context (W3C Recommendation)', by: 'W3C', year: 2021, kind: 'spec', url: 'https://www.w3.org/TR/trace-context/' },
  rfc9111: { title: 'RFC 9111: HTTP Caching', by: 'IETF', year: 2022, kind: 'spec', url: 'https://www.rfc-editor.org/rfc/rfc9111' },
  sseSpec: { title: 'HTML Living Standard: Server-sent events', by: 'WHATWG', year: 2024, kind: 'spec', url: 'https://html.spec.whatwg.org/multipage/server-sent-events.html' },
  rfc7519: { title: 'RFC 7519: JSON Web Token (JWT)', by: 'IETF', year: 2015, kind: 'spec', url: 'https://www.rfc-editor.org/rfc/rfc7519' },
  gdpr: { title: 'General Data Protection Regulation (EU) 2016/679', by: 'European Union', year: 2016, kind: 'spec', url: 'https://eur-lex.europa.eu/eli/reg/2016/679/oj' },
  graphqlSpec: { title: 'GraphQL Specification', by: 'GraphQL Foundation', year: 2021, kind: 'spec', url: 'https://spec.graphql.org/' },

  protobufEncoding: { title: 'Protocol Buffers: Encoding', by: 'protobuf.dev', year: 2024, kind: 'docs', url: 'https://protobuf.dev/programming-guides/encoding/' },
  grpcDocs: { title: 'gRPC documentation', by: 'gRPC authors', year: 2024, kind: 'docs', url: 'https://grpc.io/docs/' },
  kafkaDocs: { title: 'Apache Kafka documentation', by: 'Apache Software Foundation', year: 2024, kind: 'docs', url: 'https://kafka.apache.org/documentation/' },
  kafkaStreamsDocs: { title: 'Kafka Streams documentation', by: 'Apache Software Foundation', year: 2024, kind: 'docs', url: 'https://kafka.apache.org/documentation/streams/' },
  redisHll: { title: 'HyperLogLog (Redis data types)', by: 'Redis documentation', year: 2024, kind: 'docs', url: 'https://redis.io/docs/latest/develop/data-types/probabilistic/hyperloglogs/' },
  pgIndexes: { title: 'PostgreSQL documentation: Indexes', by: 'The PostgreSQL Global Development Group', year: 2024, kind: 'docs', url: 'https://www.postgresql.org/docs/current/indexes.html' },
  esDocs: { title: 'Elasticsearch Guide', by: 'Elastic', year: 2024, kind: 'docs', url: 'https://www.elastic.co/guide/en/elasticsearch/reference/current/index.html' },
  k8sDocs: { title: 'Kubernetes documentation', by: 'The Kubernetes Authors', year: 2024, kind: 'docs', url: 'https://kubernetes.io/docs/' },
  otelDocs: { title: 'OpenTelemetry documentation', by: 'OpenTelemetry', year: 2024, kind: 'docs', url: 'https://opentelemetry.io/docs/' },
  k6Docs: { title: 'Grafana k6 documentation', by: 'Grafana Labs', year: 2024, kind: 'docs', url: 'https://grafana.com/docs/k6/latest/' },
  awsDr: { title: 'Disaster Recovery of Workloads on AWS: Recovery in the Cloud', by: 'AWS whitepaper', year: 2021, kind: 'docs', url: 'https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-workloads-on-aws.html' },
  stripeIdem: { title: 'Idempotent requests', by: 'Stripe API reference', year: 2024, kind: 'docs', url: 'https://docs.stripe.com/api/idempotent_requests' },

  envoyLb: { title: 'Introduction to modern network load balancing and proxying', by: 'Matt Klein', year: 2017, kind: 'article', url: 'https://blog.envoyproxy.io/introduction-to-modern-network-load-balancing-and-proxying-a57f6ff80236' },
  awsBackoff: { title: 'Timeouts, retries, and backoff with jitter', by: "Marc Brooker, Amazon Builders' Library", year: 2019, kind: 'article', url: 'https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/' },
  awsIdem: { title: 'Making retries safe with idempotent APIs', by: "Malcolm Featherstone, Amazon Builders' Library", year: 2021, kind: 'article', url: 'https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-apis/' },
  snowflake: { title: 'Announcing Snowflake', by: 'Twitter Engineering', year: 2010, kind: 'article', url: 'https://blog.x.com/engineering/en_us/a/2010/announcing-snowflake' },
  stripeVersioning: { title: 'APIs as infrastructure: future-proofing Stripe with versioning', by: 'Brandur Leach', year: 2017, kind: 'article', url: 'https://stripe.com/blog/api-versioning' },
  fowlerCb: { title: 'CircuitBreaker', by: 'Martin Fowler', year: 2014, kind: 'article', url: 'https://martinfowler.com/bliki/CircuitBreaker.html' },
  fowlerBg: { title: 'BlueGreenDeployment', by: 'Martin Fowler', year: 2010, kind: 'article', url: 'https://martinfowler.com/bliki/BlueGreenDeployment.html' },
  fowlerCanary: { title: 'CanaryRelease', by: 'Danilo Sato', year: 2014, kind: 'article', url: 'https://martinfowler.com/bliki/CanaryRelease.html' },
  chaosPrinciples: { title: 'Principles of Chaos Engineering', by: 'principlesofchaos.org', year: 2019, kind: 'article', url: 'https://principlesofchaos.org/' },
  cfCdn: { title: 'What is a CDN?', by: 'Cloudflare Learning Center', year: 2024, kind: 'article', url: 'https://www.cloudflare.com/learning/cdn/what-is-a-cdn/' },
} satisfies Record<string, Source>

export type SourceId = keyof typeof SOURCES
