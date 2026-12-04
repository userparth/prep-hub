import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'retries-with-backoff-and-circuit-breakers',
  summary:
    'Retries hide brief failures, but naive retries multiply load exactly when a dependency is struggling. **Exponential backoff with jitter** spreads retries out in time, **retry budgets** cap how much extra load they add, and **idempotency** makes repeating a request safe. A **circuit breaker** stops calling a dependency that keeps failing, fails fast, and probes for recovery.',
  example: {
    title: 'Push provider having a bad minute',
    body: `The notification service calls a push provider (APNs/FCM) for offline users. The provider starts timing out.

- Each call has a 2 s timeout and up to 3 retries with full-jitter backoff (base 100 ms, cap 5 s).
- After 50% of calls in the last 20 fail, the breaker **opens**: pushes go straight to a retry queue without calling the provider.
- After 30 s it goes **half-open** and lets 5 trial calls through. They succeed, so it **closes** and the queue drains at a limited rate.

Every push carries an idempotency key (the notification id) so a retry after a lost response does not buzz the phone twice.`,
  },
  internals: [
    {
      heading: 'What to retry',
      body: `Retry only failures that may be transient: timeouts, connection resets, \`503\`, \`429\` (honour \`Retry-After\`). Do not retry \`400\`, \`401\`, \`404\` or validation errors; they will fail again.

Retry only operations that are **idempotent** or made idempotent with a client-supplied key the server stores alongside the result. A timeout does not tell you whether the server did the work.`,
    },
    {
      heading: 'Backoff and jitter',
      body: `Exponential backoff waits \`base * 2^attempt\`, capped. Without randomness, all clients that failed together retry together in synchronized waves. **Full jitter** picks the wait uniformly:

\`\`\`
sleep = random(0, min(cap, base * 2 ** attempt))
\`\`\`

This spreads the retry load evenly and, in Brooker's simulations, finishes the total work with far fewer calls than fixed or un-jittered backoff.`,
    },
    {
      heading: 'Retry amplification and budgets',
      body: `If each of 4 layers retries 3 times (4 attempts), one failing call at the bottom can become \`4^4 = 256\` calls. Rules that keep this in check:

- Retry at **one layer**, usually closest to the caller that knows the deadline.
- Use a **retry budget**: e.g. retries may be at most 10% of requests per client; beyond that, fail.
- Propagate a **deadline** so inner calls do not retry after the outer caller gave up.`,
    },
    {
      heading: 'Circuit breaker states',
      body: `- **Closed**: calls pass; failures are counted over a rolling window.
- **Open**: when the failure rate crosses a threshold (with a minimum call count), calls fail immediately or use a fallback, for a cool-down period.
- **Half-open**: after the cool-down, allow a few trial calls. Success closes the breaker; any failure reopens it.

Failing fast frees threads and connections that would otherwise wait on timeouts, which is how one slow dependency drags down its callers.`,
    },
    {
      heading: 'Fallbacks and companions',
      body: `When the breaker is open, choose a fallback: cached data, a degraded response, or queueing the work for later. Pair breakers with **timeouts** on every remote call and **bulkheads** (separate pools per dependency) so one bad dependency cannot exhaust shared resources.`,
    },
  ],
  tradeoffs: [
    'Retries raise success rates for transient faults but add load and latency; without jitter and budgets they can turn a blip into an outage.',
    'Aggressive breaker thresholds protect callers quickly but can trip on brief noise; lenient ones react too late.',
    'Fail-fast keeps the caller healthy but the user sees errors or degraded data unless a fallback exists.',
    'Idempotency keys make retries safe but need server-side storage and an expiry policy.',
  ],
  diagrams: [
    {
      kind: 'sequence',
      actors: ['Notifier', 'Breaker', 'Push provider'],
      steps: [
        { from: 'Notifier', to: 'Breaker', label: 'send push (closed)' },
        { from: 'Breaker', to: 'Push provider', label: 'call, 2 s timeout' },
        { from: 'Push provider', to: 'Breaker', label: 'timeout', dashed: true },
        { from: 'Notifier', to: 'Notifier', label: 'sleep random(0, 200 ms)' },
        { from: 'Breaker', to: 'Breaker', label: 'failure rate 60%: OPEN' },
        { from: 'Notifier', to: 'Breaker', label: 'send push' },
        { from: 'Breaker', to: 'Notifier', label: 'fail fast: enqueue retry', dashed: true },
        { from: 'Breaker', to: 'Breaker', label: '30 s later: HALF-OPEN' },
        { from: 'Breaker', to: 'Push provider', label: 'trial call' },
        { from: 'Push provider', to: 'Breaker', label: '200 OK: CLOSED', dashed: true },
      ],
      caption: 'While open, the breaker answers instantly instead of letting calls pile up on timeouts.',
    },
    {
      kind: 'stack',
      layers: [
        { label: 'Closed', detail: 'All calls pass; count failures over a rolling window', tone: 'service' },
        { label: 'Open', detail: 'Failure rate over threshold: reject at once, use fallback, wait cool-down', tone: 'note' },
        { label: 'Half-open', detail: 'Let a few trial calls through; success closes, failure reopens', tone: 'infra' },
      ],
      caption: 'The breaker is a small state machine driven by recent failure rate and a timer.',
    },
  ],
  practice: [
    {
      q: 'Why add jitter to exponential backoff?',
      a: 'Clients that failed at the same moment would otherwise retry at the same moments, hitting the recovering service in synchronized spikes. Randomizing spreads retries evenly over time.',
    },
    {
      q: 'Base 100 ms, cap 5 s, full jitter. What is the maximum wait before the 4th retry (attempt = 3)?',
      a: '`min(5000, 100 × 2^3) = 800 ms`, so the wait is uniform between 0 and 800 ms.',
    },
    {
      q: 'A call to "send message" timed out. Is it safe to retry?',
      a: 'Only if the server dedupes it, for example by a client-generated message id stored with a unique constraint. Otherwise the original may have succeeded and the retry creates a duplicate message.',
    },
    {
      q: 'Three service layers each retry 3 times. How many calls hit the bottom service for one user request if it is down?',
      a: 'Each layer makes 4 attempts, so 4 × 4 × 4 = 64 calls. Retry at one layer and use a budget to avoid this.',
    },
    {
      q: 'Why does the breaker need a minimum call count before it can open?',
      a: 'With very few calls, one or two failures give a misleading 50–100% failure rate. A minimum sample avoids tripping on noise during quiet periods.',
    },
  ],
  exercise:
    'Wrap your notification service\'s push call in a retry helper (full jitter, max 3 retries, only on timeouts and 5xx) and a circuit breaker (opens at 50% failures over 20 calls, 30 s cool-down). Add a fake provider that you can switch to "slow" and graph calls per second to it with and without the breaker.',
  sources: [
    { source: 'awsBackoff' },
    { source: 'releaseIt', at: 'Ch. 4, Stability Antipatterns; Ch. 5, Stability Patterns' },
    { source: 'fowlerCb' },
    { source: 'sre', at: 'Ch. 22, Addressing Cascading Failures' },
    { source: 'awsIdem' },
  ],
}

export default lesson
