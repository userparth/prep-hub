import type { Lesson } from '../types'

const lesson: Lesson = {
  topicId: 'security-and-gdpr-oauth-jwt-encryption-pii',
  summary:
    'Security in a distributed system rests on a few building blocks: **OAuth 2.0** to delegate access, **JWTs** as signed, self-contained tokens, **encryption** in transit and at rest, and careful handling of **personal data (PII)**. GDPR adds legal duties: a lawful basis for every use of personal data, and user rights such as access, erasure and portability. Design these in from the start; retrofitting them into a running system is painful.',
  example: {
    title: 'Signing in to the chat app and deleting an account',
    body: `The mobile app signs users in with the authorization code flow plus PKCE. The auth server returns a 10-minute access token (a JWT) and a refresh token. The API gateway validates the JWT signature and claims on every request; services trust the \`sub\` claim as the user id.

A user asks to delete their account. The system marks the account, revokes refresh tokens, deletes the profile and messages from the primary store, publishes a \`user.erased\` event so search, analytics and the notification service purge their copies, and lets backups age out under a documented retention period.`,
  },
  internals: [
    {
      heading: 'OAuth 2.0: authorization code + PKCE',
      body: `OAuth lets a client get an access token for a user without seeing the user's password. Roles: **resource owner** (user), **client** (app), **authorization server**, **resource server** (API).

In the authorization code flow, the client sends the user's browser to the auth server, the user logs in and consents, and the auth server redirects back with a short-lived **code**. The client exchanges the code at the token endpoint for tokens.

**PKCE** protects public clients (mobile, single-page apps) that cannot keep a secret: the client creates a random \`code_verifier\`, sends its SHA-256 hash (\`code_challenge\`) with the first request, and must present the original verifier when redeeming the code. A stolen code is useless without it. The old implicit flow is discouraged; use code + PKCE everywhere.`,
    },
    {
      heading: 'JWT structure and validation',
      body: `A JWT is three base64url parts joined by dots: \`header.payload.signature\`. The header names the algorithm (\`RS256\`, \`ES256\`) and key id (\`kid\`); the payload holds claims such as \`iss\`, \`sub\`, \`aud\`, \`exp\`, \`iat\`, and scopes. The payload is **encoded, not encrypted**: anyone can read it.

To validate: pick the key by \`kid\` from the issuer's published keys (JWKS), check the signature with an **allow-listed algorithm** (never accept \`none\`, never let the token choose), then check \`iss\`, \`aud\`, \`exp\` and \`nbf\`. Because JWTs are verified locally they are hard to revoke, so keep access tokens short-lived and use refresh tokens that the server can revoke.`,
    },
    {
      heading: 'Encryption in transit and at rest',
      body: `- **In transit**: TLS on every hop, including service to service inside the network (mTLS gives both sides an identity).
- **At rest**: disk or database encryption protects against stolen media. **Envelope encryption** uses a key management service: data is encrypted with a data key, and the data key is encrypted with a master key that never leaves the KMS.
- **Field-level** encryption for the most sensitive columns (phone, email) limits who can read them even with database access.
- Hash passwords with a slow, salted algorithm (bcrypt, scrypt, Argon2), never with plain SHA-256.`,
    },
    {
      heading: 'GDPR basics for engineers',
      body: `Every processing of personal data needs a **lawful basis**: consent, contract, legal obligation, vital interests, public task, or legitimate interests. Users have rights including **access** (get a copy of their data), **rectification**, **erasure** ("right to be forgotten"), **restriction**, **objection**, and **portability** (receive their data in a machine-readable format). Responses are generally due within one month. Principles such as data minimisation and storage limitation mean: collect less, keep it for a defined time.`,
    },
    {
      heading: 'Designing for PII',
      body: `Keep a data map of where each kind of personal data lives. Key everything by a user id so erasure and export can find it. Prefer **pseudonymous ids** in logs, events and analytics instead of emails or phone numbers. A useful trick is **crypto-shredding**: encrypt each user's data with a per-user key and delete the key to make copies (including those in backups and immutable logs) unreadable.`,
    },
  ],
  tradeoffs: [
    'Stateless JWTs avoid a lookup per request but cannot be revoked instantly; short lifetimes plus refresh tokens are the usual middle ground.',
    'Validating tokens only at the gateway is simple but trusts the internal network; validating in each service is safer but adds work.',
    'Field-level encryption protects sensitive columns but blocks indexing and searching on them.',
    'Erasure is easy in one database and hard across caches, search indexes, event logs and backups; plan the fan-out early.',
  ],
  diagrams: [
    {
      kind: 'sequence',
      actors: ['Chat app', 'Browser', 'Auth server', 'Chat API'],
      steps: [
        { from: 'Chat app', to: 'Chat app', label: 'Make verifier, hash = challenge' },
        { from: 'Chat app', to: 'Browser', label: 'Open /authorize + challenge' },
        { from: 'Browser', to: 'Auth server', label: 'User logs in and consents' },
        { from: 'Auth server', to: 'Chat app', label: 'Redirect with code', dashed: true },
        { from: 'Chat app', to: 'Auth server', label: 'POST /token: code + verifier' },
        { from: 'Auth server', to: 'Auth server', label: 'Check hash(verifier)' },
        { from: 'Auth server', to: 'Chat app', label: 'Access JWT + refresh token', dashed: true },
        { from: 'Chat app', to: 'Chat API', label: 'Bearer JWT' },
        { from: 'Chat API', to: 'Chat API', label: 'Verify sig, iss, aud, exp' },
      ],
      caption: 'The code alone is useless to an attacker because only the app knows the verifier that matches the challenge.',
    },
    {
      kind: 'flow',
      nodes: [
        { id: 'req', label: 'Erasure request', sub: 'user id 42', col: 0, row: 1, tone: 'client' },
        { id: 'acct', label: 'Account service', sub: 'revoke tokens', col: 1, row: 1, tone: 'service' },
        { id: 'db', label: 'Primary DB', sub: 'delete rows', col: 2, row: 0, tone: 'data' },
        { id: 'bus', label: 'user.erased', sub: 'event topic', col: 2, row: 2, tone: 'queue' },
        { id: 'es', label: 'Search index', sub: 'delete by user', col: 3, row: 1, tone: 'data' },
        { id: 'an', label: 'Analytics', sub: 'drop or pseudonymise', col: 3, row: 3, tone: 'data' },
        { id: 'kms', label: 'KMS', sub: 'delete per-user key', col: 2, row: 3, tone: 'infra' },
      ],
      edges: [
        { from: 'req', to: 'acct' },
        { from: 'acct', to: 'db' },
        { from: 'acct', to: 'bus', label: 'publish' },
        { from: 'bus', to: 'es' },
        { from: 'bus', to: 'an' },
        { from: 'acct', to: 'kms', label: 'crypto-shred', dashed: true },
      ],
      caption: 'Erasure is a fan-out: every system holding a copy must react, and crypto-shredding covers the ones that cannot.',
    },
  ],
  practice: [
    {
      q: 'Why does a mobile app need PKCE with the authorization code flow?',
      a: 'A mobile app cannot keep a client secret, and another app could intercept the redirect carrying the code. PKCE binds the code to a secret verifier that only the original app holds, so an intercepted code cannot be redeemed.',
    },
    {
      q: 'List the checks a service must make before trusting a JWT.',
      a: 'Verify the signature with a key from the trusted issuer, using an allow-listed algorithm; then check `iss`, `aud`, `exp` (and `nbf`), and finally that the scopes allow the operation.',
    },
    {
      q: 'A user is banned. How do you stop their already-issued JWTs from working?',
      a: 'Keep access tokens short (minutes) and revoke the refresh token so no new ones are issued. For instant effect, keep a small deny list of token ids or user ids checked at the gateway until the old tokens expire.',
    },
    {
      q: 'How can you honour erasure when messages also live in immutable backups?',
      a: 'Either keep backups for a short documented retention so data ages out, or encrypt each user\'s data with a per-user key and delete the key (crypto-shredding), which makes the backup copies unreadable.',
    },
    {
      q: 'What does the right to portability require you to build?',
      a: 'An export that gathers the user\'s own data (profile, messages they sent, settings) across services and delivers it in a structured, machine-readable format such as JSON.',
    },
  ],
  exercise:
    'Add JWT validation middleware to the chat API: fetch the issuer\'s JWKS, cache keys by `kid`, allow only `RS256`, and check `iss`, `aud` and `exp`. Then build a `DELETE /me` endpoint that publishes `user.erased` and make the notification service and search indexer consume it and purge that user\'s data. Write a test that the user\'s data is gone everywhere.',
  sources: [
    { source: 'rfc6749' },
    { source: 'rfc7636' },
    { source: 'rfc9700' },
    { source: 'rfc7519' },
    { source: 'gdpr' },
    { source: 'msPatterns', at: 'Ch. 11, Developing production-ready services' },
  ],
}

export default lesson
