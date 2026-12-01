/** A dull, ordinary-looking engineering doc shown while the app is hidden. */
export function Decoy({ onExit }: { onExit: () => void }) {
  return (
    <div className="decoy">
      <div className="decoy-bar">
        <span>Docs</span>
        <span className="sep">/</span>
        <span>Engineering</span>
        <span className="sep">/</span>
        <span>Messaging</span>
        <span className="decoy-spacer" />
        <span className="decoy-meta">Last edited 2 days ago</span>
        <button className="decoy-exit" onClick={onExit} title="" aria-label="Back" />
      </div>
      <article className="decoy-doc">
        <h1>Messaging service – design notes</h1>
        <p className="decoy-meta">Owner: Platform team · Status: Draft · v0.3</p>
        <h2>1. Context</h2>
        <p>
          The messaging service handles 1:1 and group conversations, delivery receipts and push fan-out. This page
          collects the current design, open questions, and the trade-offs we discussed in the last sync.
        </p>
        <h2>2. Components</h2>
        <table>
          <thead>
            <tr>
              <th>Component</th>
              <th>Responsibility</th>
              <th>Owner</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Gateway</td>
              <td>Auth, rate limits, WebSocket termination</td>
              <td>Platform</td>
            </tr>
            <tr>
              <td>Chat API</td>
              <td>Send / fetch messages, conversation metadata</td>
              <td>Messaging</td>
            </tr>
            <tr>
              <td>Fan-out worker</td>
              <td>Consumes message events, writes inboxes, triggers push</td>
              <td>Messaging</td>
            </tr>
            <tr>
              <td>Notification service</td>
              <td>APNs / FCM delivery, retries, user preferences</td>
              <td>Notifications</td>
            </tr>
          </tbody>
        </table>
        <h2>3. Data model</h2>
        <p>
          Messages are partitioned by conversation id. Reads are served newest-first with a cursor; history older than 90
          days moves to cold storage. Delivery state is kept per recipient.
        </p>
        <h2>4. Open questions</h2>
        <ul>
          <li>Retention policy for attachments – check with legal.</li>
          <li>Do we need ordering guarantees across devices, or per device only?</li>
          <li>Alerting thresholds for fan-out lag.</li>
        </ul>
      </article>
    </div>
  )
}
