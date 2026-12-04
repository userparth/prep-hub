import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'kubernetes-ci-cd-blue-green-and-canary-releases',
  summary:
    'Kubernetes runs containers by reconciling a declared desired state: you say "three replicas of chat-api v42" and controllers keep making it true. A CI/CD pipeline builds an image, tests it, and changes that desired state. How the change reaches users is the release strategy: a **rolling update** replaces pods gradually, **blue-green** switches all traffic between two full environments, and a **canary** sends a small share of traffic to the new version and widens it only while metrics stay healthy.',
  example: {
    title: 'Shipping a new chat-api version',
    body: `A merge to \`main\` triggers CI: unit tests, build image \`chat-api:9f3c2a1\`, push to the registry, run integration tests against a temporary namespace. CD updates the image tag in the deployment manifest (GitOps) and the cluster starts a canary:

- 5% of requests go to the new pods for 10 minutes while error rate and p99 latency are compared with the stable pods.
- Healthy → 25% → 50% → 100%. Unhealthy → traffic goes back to stable automatically.

WebSocket servers use a rolling update with long \`terminationGracePeriodSeconds\` so connected clients are drained and reconnect elsewhere.`,
  },
  internals: [
    {
      heading: 'Core objects',
      body: `- **Pod**: one or more containers sharing a network namespace; the unit that gets scheduled.
- **ReplicaSet**: keeps N identical pods running from one pod template.
- **Deployment**: manages ReplicaSets over time. Changing the pod template creates a new ReplicaSet and scales it up while scaling the old one down; old ReplicaSets are kept for rollback.
- **Service**: a stable virtual IP and DNS name that load-balances to pods matched by a **label selector**. Only ready pods receive traffic.
- **Ingress / Gateway API**: L7 routing from outside the cluster, where weighted traffic splits for canaries usually live.
- Other controllers: StatefulSet (stable identity and storage), DaemonSet (one pod per node), and run-to-completion batch workloads.`,
    },
    {
      heading: 'Probes',
      body: `- **Readiness** probe: is the pod able to serve now? Failing removes it from Service endpoints but does not restart it.
- **Liveness** probe: is the process stuck? Failing restarts the container. Keep it cheap and independent of downstream services, or one slow database restarts your whole fleet.
- **Startup** probe: holds off liveness checks until a slow-starting app is up.

On shutdown, a pod gets SIGTERM, is removed from endpoints, and has the grace period to finish in-flight work before SIGKILL.`,
    },
    {
      heading: 'Rolling update',
      body: `The default Deployment strategy. \`maxSurge\` sets how many extra pods may exist during the update and \`maxUnavailable\` how many may be missing. With 10 replicas, \`maxSurge: 25%\` and \`maxUnavailable: 0\`, Kubernetes adds up to 3 new pods, waits for readiness, removes old ones, and repeats. Old and new versions serve traffic at the same time, so the API and the database schema must be compatible both ways. \`kubectl rollout undo\` returns to the previous ReplicaSet.`,
    },
    {
      heading: 'Blue-green',
      body: `Run two full environments: **blue** (live) and **green** (new). Deploy and test green while blue serves users, then switch the router (for example, change the Service selector from \`version: blue\` to \`version: green\`). Rollback is switching back, which is instant as long as blue is still running. Costs double capacity during the release, and data changes still need care because both versions share the database.`,
    },
    {
      heading: 'Canary and progressive delivery',
      body: `Send a small, measured share of real traffic to the new version and compare its metrics (errors, latency, saturation, business signals) with the stable version before widening. Splits are done by weights at the ingress or service mesh, or by pod ratios behind one Service (coarse). Tools such as Argo Rollouts or Flagger automate steps and rollback based on metric analysis. Canaries catch problems tests miss, at the cost of a slower rollout and the need for good per-version metrics.`,
    },
  ],
  tradeoffs: [
    'Rolling updates need no spare capacity but run two versions side by side and roll back only as fast as they rolled forward.',
    'Blue-green gives instant cutover and rollback but doubles resources during the release and switches every user at once.',
    'Canaries limit the blast radius to a small share of users but need trustworthy per-version metrics and take longer.',
    'Every strategy requires backward-compatible schema changes (expand, migrate, then contract), because old and new code meet the same database.',
    'Aggressive liveness probes cause restart storms; when unsure, rely on readiness and keep liveness simple.',
  ],
  diagrams: [
    {
      kind: 'flow',
      nodes: [
        { id: 'git', label: 'Git push', sub: 'merge to main', col: 0, row: 1, tone: 'client' },
        { id: 'ci', label: 'CI pipeline', sub: 'test, build, scan', col: 1, row: 1, tone: 'infra' },
        { id: 'reg', label: 'Image registry', sub: 'chat-api:9f3c2a1', col: 2, row: 0, tone: 'data' },
        { id: 'cd', label: 'CD / GitOps', sub: 'update manifest', col: 2, row: 2, tone: 'infra' },
        { id: 'ing', label: 'Ingress', sub: 'weighted split', col: 3, row: 1, tone: 'infra' },
        { id: 'st', label: 'Stable pods', sub: 'v41, 95%', col: 4, row: 0, tone: 'service' },
        { id: 'can', label: 'Canary pods', sub: 'v42, 5%', col: 4, row: 2, tone: 'service' },
        { id: 'met', label: 'Metrics analysis', sub: 'errors, p99 vs stable', col: 3, row: 3, tone: 'note' },
      ],
      edges: [
        { from: 'git', to: 'ci' },
        { from: 'ci', to: 'reg', label: 'push image' },
        { from: 'ci', to: 'cd' },
        { from: 'cd', to: 'ing', label: 'set weights' },
        { from: 'ing', to: 'st', label: '95%' },
        { from: 'ing', to: 'can', label: '5%' },
        { from: 'can', to: 'met', dashed: true },
        { from: 'met', to: 'cd', label: 'promote/abort', dashed: true },
      ],
      caption: 'The pipeline does not stop at deploy: metrics from the canary decide whether traffic widens or rolls back.',
    },
    {
      kind: 'stack',
      layers: [
        { label: 'Canary', detail: 'Small traffic share first, widen on healthy metrics. Smallest blast radius.', tone: 'service' },
        { label: 'Blue-green', detail: 'Two full environments, one switch. Instant rollback, double capacity.', tone: 'service' },
        { label: 'Rolling update', detail: 'Replace pods in batches (maxSurge/maxUnavailable). No spare capacity.', tone: 'infra' },
        { label: 'Recreate', detail: 'Stop all old pods, then start new ones. Simple but causes downtime.', tone: 'data' },
      ],
      caption: 'Strategies higher up give more control over risk in exchange for more tooling or capacity.',
    },
  ],
  practice: [
    {
      q: 'Explain why a failing liveness probe that checks the database can take down the whole service.',
      a: 'If the database slows down, every pod fails liveness at once and Kubernetes restarts them all, which adds cold starts on top of the outage. Database health belongs in readiness (or nowhere); liveness should only check that the process itself responds.',
    },
    {
      q: 'With 12 replicas, maxSurge 25% and maxUnavailable 0, how many pods can exist at most during a rollout?',
      a: '25% of 12 is 3, so up to 15 pods, and never fewer than 12 ready ones.',
    },
    {
      q: 'You need to rename a database column used by chat-api. How do you release it safely with a rolling update?',
      a: 'Expand and contract: add the new column and write to both, backfill, switch reads to the new column in a later release, and drop the old column only after no running version uses it.',
    },
    {
      q: 'When would you prefer blue-green over a canary?',
      a: 'When the change must switch for all users at once (for example, a protocol change both sides must agree on), when traffic is too low for canary metrics to be meaningful, or when you want a fully tested environment before any user sees it.',
    },
    {
      q: 'How do you roll out new WebSocket servers without dropping every connection at once?',
      a: 'Use a rolling update with a small maxUnavailable, a preStop hook and long grace period, and have pods close sockets gradually with a reconnect hint so clients move over with jitter.',
    },
  ],
  exercise:
    'Run the chat API on a local cluster (kind or minikube) as a Deployment behind a Service with readiness and liveness probes. Do a rolling update while a load script hits the API and confirm zero failed requests. Then do a manual canary: a second Deployment with label `track: canary` and 1 of 10 pods, compare error rates, and promote or delete it.',
  sources: [
    { source: 'k8sDocs' },
    { source: 'fowlerBg' },
    { source: 'fowlerCanary' },
    { source: 'contDelivery' },
    { source: 'msPatterns', at: 'Ch. 12, Deploying microservices' },
  ],
}

export default lesson
