import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'observability-logs-metrics-tracing',
  summary:
    'Observability is how well you can explain what a running system is doing from the outside. **Metrics** are cheap numeric time series for dashboards and alerts, **logs** are detailed per-event records, and **traces** stitch one request together across services. You alert on metrics, then use traces and logs to find the cause.',
  example: {
    title: 'A slow message send',
    body: `Users report that messages sometimes take seconds to appear. The dashboard shows p99 of \`chat_send_latency_seconds\` jumped from 120 ms to 2.1 s, while p50 is flat, so only some requests are slow.

You open traces for slow sends. Each trace has spans: \`gateway\` → \`chat-api.send\` → \`db.insert\` → \`kafka.produce\` → \`fanout\`. The slow ones all spend 1.9 s in \`kafka.produce\`. Filtering logs by that \`trace_id\` shows \`NOT_ENOUGH_REPLICAS\` retries on one partition, because a broker was restarting.`,
  },
  internals: [
    {
      heading: 'Metrics: counters, gauges, histograms',
      body: `- **Counter**: only goes up (requests, errors). You chart its rate.
- **Gauge**: a value that moves up and down (open WebSockets, queue depth).
- **Histogram**: counts per latency bucket, so percentiles can be computed after aggregation across instances. Averages of per-host percentiles are wrong; merge buckets instead.

Each unique label combination is its own series. A label like \`user_id\` with 10M values creates 10M series and can take down the metrics store. Keep labels low-cardinality (route, status, region).`,
    },
    {
      heading: 'What to measure: golden signals',
      body: `For every user-facing service track **latency**, **traffic**, **errors** and **saturation** (how full the scarcest resource is). Split latency of successes from failures, since fast errors can make latency look good. Alert on symptoms users feel, ideally on SLO burn rate, not on every CPU spike.`,
    },
    {
      heading: 'Logs: structured and correlated',
      body: `Write logs as JSON with fixed fields: \`ts\`, \`level\`, \`service\`, \`trace_id\`, \`msg\` and context. Structured logs can be indexed and filtered instead of grepped. Logs are the most expensive signal per byte: at 5k req/s and 1 KB per request you write about 430 GB/day, so sample debug logs and keep errors.`,
    },
    {
      heading: 'Traces: spans and context propagation',
      body: `A **trace** is a tree of **spans**; each span has a name, start, duration, attributes and a parent id. The trace id travels with the request in a header (W3C \`traceparent\`: version, 16-byte trace id, 8-byte parent span id, flags) and through Kafka message headers. Every hop creates a child span and passes the context along.

Tracing every request is costly, so systems **sample**: head sampling decides at the start (say 1%), tail sampling keeps whole traces after they finish if they were slow or failed.`,
    },
    {
      heading: 'The pipeline',
      body: `Services emit via an SDK (OpenTelemetry) to a local **collector**, which batches, samples and exports: metrics to a time-series store (Prometheus pulls by scraping \`/metrics\`), logs to a search store, traces to a trace backend. Telemetry must never block the request path: drop data under pressure rather than slow users down.`,
    },
  ],
  tradeoffs: [
    'Metrics are cheap and great for alerting but lose detail; logs keep detail but cost the most to store and search.',
    'High-cardinality labels make metrics more useful per query but can explode storage and memory.',
    'Head sampling is simple and cheap but misses rare slow requests; tail sampling catches them but needs a buffer of every in-flight trace.',
    'More instrumentation helps debugging but adds latency, CPU and noise; alert on symptoms, not causes, to avoid paging fatigue.',
  ],
  diagrams: [
    {
      kind: 'flow',
      nodes: [
        { id: 'gw', label: 'API gateway', sub: 'starts trace', col: 0, row: 1, tone: 'infra' },
        { id: 'api', label: 'Chat API', sub: 'child spans', col: 1, row: 0, tone: 'service' },
        { id: 'k', label: 'Kafka', sub: 'traceparent header', col: 1, row: 2, tone: 'queue' },
        { id: 'col', label: 'OTel collector', sub: 'batch, sample, export', col: 2, row: 1, tone: 'infra' },
        { id: 'm', label: 'Metrics store', sub: 'time series, alerts', col: 3, row: 0, tone: 'data' },
        { id: 'l', label: 'Log store', sub: 'indexed JSON', col: 3, row: 1, tone: 'data' },
        { id: 't', label: 'Trace backend', sub: 'span trees', col: 3, row: 2, tone: 'data' },
      ],
      edges: [
        { from: 'gw', to: 'api', label: 'trace ctx' },
        { from: 'api', to: 'k', label: 'trace ctx' },
        { from: 'api', to: 'col', label: 'OTLP' },
        { from: 'k', to: 'col', label: 'OTLP', dashed: true },
        { from: 'col', to: 'm' },
        { from: 'col', to: 'l' },
        { from: 'col', to: 't' },
      ],
      caption: 'One trace id flows with the request, and a collector fans the three signals out to stores built for each.',
    },
    {
      kind: 'stack',
      layers: [
        { label: 'Alerts', detail: 'SLO burn rate on metrics pages a human', tone: 'note' },
        { label: 'Metrics', detail: 'Which service and when: rates, errors, latency histograms', tone: 'service' },
        { label: 'Traces', detail: 'Which hop in the request is slow or failing', tone: 'infra' },
        { label: 'Logs', detail: 'Why: the exact error and context, found by trace_id', tone: 'data' },
      ],
      caption: 'Debugging usually moves down this stack, from cheap aggregate signals to expensive detailed ones.',
    },
  ],
  practice: [
    {
      q: 'Why can you not average the p99 latency reported by each of 20 instances?',
      a: 'Percentiles do not compose: the average of p99s is not the p99 of all requests and hides a single bad host. Export histograms and sum the bucket counts across instances, then compute the percentile.',
    },
    {
      q: 'An engineer adds `user_id` as a label on the request counter. What happens?',
      a: 'Every user creates new time series, so series count grows with the user base. Memory and storage in the metrics system blow up and queries slow down. Put user ids in logs or trace attributes instead.',
    },
    {
      q: 'How does a trace survive an async hop through Kafka?',
      a: 'The producer injects the trace context into message headers. The consumer extracts it and starts a span linked to (or a child of) the producer span, so the fan-out work joins the same trace.',
    },
    {
      q: 'Estimate log volume: 3k messages/s, each send writes 4 log lines of 300 bytes.',
      a: '3,000 × 4 × 300 B = 3.6 MB/s, about 310 GB/day before compression. That is why debug logs are sampled and retention is tiered.',
    },
    {
      q: 'What are the four golden signals and why alert on symptoms rather than causes?',
      a: 'Latency, traffic, errors, saturation. Symptoms map to user pain, so every page is actionable; cause-based alerts (high CPU) fire often without user impact and train people to ignore pages.',
    },
  ],
  exercise:
    'Add OpenTelemetry to the chat API and the fan-out worker. Propagate `traceparent` through Kafka headers, export to a local Jaeger or Tempo, and expose a `chat_send_latency_seconds` histogram to Prometheus. Inject a 500 ms sleep in one hop and find it from the dashboard down to the log line.',
  sources: [
    { source: 'sre', at: 'Ch. 6, Monitoring Distributed Systems' },
    { source: 'srewb', at: 'Ch. 4, Monitoring; Ch. 5, Alerting on SLOs' },
    { source: 'dapper' },
    { source: 'otelDocs' },
    { source: 'traceContext' },
    { source: 'xu2', at: 'Ch. 5, Metrics monitoring and alerting' },
  ],
}

export default lesson
