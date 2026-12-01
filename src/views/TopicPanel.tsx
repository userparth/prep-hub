import { useEffect, useState } from 'react'
import { ALL_TOPICS, KIND_HELP } from '../data/plan'
import { emptyTopic, setState, today, updateTopic, useStore, type TopicState } from '../lib/store'
import { newCard } from '../lib/srs'
import { pretty } from '../lib/dates'

const FIELDS: { key: keyof TopicState; label: string; hint: string }[] = [
  { key: 'problem', label: 'The problem', hint: 'What goes wrong without this? When do you need it?' },
  { key: 'solution', label: 'How it is solved', hint: 'The mechanism, in your own words.' },
  { key: 'tradeoffs', label: 'Trade-offs', hint: 'What it costs. When you would NOT use it. Alternatives.' },
  { key: 'usedAt', label: 'Where you used it', hint: 'At work, or in the chat project.' },
]

export default function TopicPanel({
  topicId,
  onClose,
  onOpenTopic,
}: {
  topicId: string
  onClose: () => void
  onOpenTopic: (id: string) => void
}) {
  const s = useStore((x) => x)
  const topic = ALL_TOPICS.find((t) => t.id === topicId)!
  const st = { ...emptyTopic, ...s.topics[topicId] }
  const cards = s.cards.filter((c) => c.topicId === topicId)
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')
  const key = today(s)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  function addCard() {
    if (!front.trim() || !back.trim()) return
    setState((x) => ({ ...x, cards: [...x.cards, newCard(front.trim(), back.trim(), key, topicId)] }))
    setFront('')
    setBack('')
  }

  const idx = ALL_TOPICS.indexOf(topic)
  const prev = ALL_TOPICS[idx - 1]
  const next = ALL_TOPICS[idx + 1]
  const q = encodeURIComponent(topic.title + ' system design')

  return (
    <div className="overlay" onClick={onClose}>
      <aside className="panel" onClick={(e) => e.stopPropagation()}>
        <div className="panel-head">
          <div>
            <div className="row">
              <span className={`kind kind-${topic.kind}`}>{topic.kind}</span>
              <span className="muted small">Week {topic.week}</span>
              {st.done && st.doneOn && <span className="pill">Done {pretty(st.doneOn)}</span>}
            </div>
            <h2>{topic.title}</h2>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <p className="muted small">{KIND_HELP[topic.kind]}</p>
        <div className="row small">
          <a target="_blank" rel="noreferrer" href={`https://www.youtube.com/results?search_query=${q}`}>
            Explainer videos ↗
          </a>
          <a target="_blank" rel="noreferrer" href={`https://www.google.com/search?q=${q}`}>
            Search ↗
          </a>
        </div>

        <h3>Notes in your own words</h3>
        {FIELDS.map((f) => (
          <label key={f.key} className="field">
            <span>{f.label}</span>
            <textarea
              rows={3}
              placeholder={f.hint}
              value={st[f.key] as string}
              onChange={(e) => updateTopic(topicId, { [f.key]: e.target.value })}
            />
          </label>
        ))}

        <h3>Chat project log</h3>
        <label className="field">
          <span>What you built, commit / PR links</span>
          <textarea
            rows={3}
            placeholder="e.g. Added Redis cache in front of message history API — github.com/.../pull/12"
            value={st.projectLog}
            onChange={(e) => updateTopic(topicId, { projectLog: e.target.value })}
          />
        </label>
        <label className="field">
          <span>Links & resources</span>
          <textarea
            rows={2}
            placeholder="DDIA chapter, articles, videos…"
            value={st.links}
            onChange={(e) => updateTopic(topicId, { links: e.target.value })}
          />
        </label>

        <h3>Flashcards ({cards.length})</h3>
        <div className="card-list">
          {cards.map((c) => (
            <div key={c.id} className="mini-card">
              <div>
                <b>{c.front}</b>
                <div className="muted small">{c.back}</div>
              </div>
              <button
                className="icon-btn"
                title="Delete card"
                onClick={() => setState((x) => ({ ...x, cards: x.cards.filter((y) => y.id !== c.id) }))}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
        <div className="field">
          <input placeholder="Question (e.g. When does L7 beat L4?)" value={front} onChange={(e) => setFront(e.target.value)} />
          <textarea rows={2} placeholder="Answer" value={back} onChange={(e) => setBack(e.target.value)} />
          <button className="btn" onClick={addCard} disabled={!front.trim() || !back.trim()}>
            Add card
          </button>
        </div>

        <div className="panel-foot">
          <button className="btn ghost" disabled={!prev} onClick={() => prev && onOpenTopic(prev.id)}>
            ← Prev
          </button>
          <button
            className={`btn ${st.done ? '' : 'primary'}`}
            onClick={() => updateTopic(topicId, { done: !st.done, doneOn: !st.done ? key : undefined })}
          >
            {st.done ? 'Mark not done' : 'Mark done'}
          </button>
          <button className="btn ghost" disabled={!next} onClick={() => next && onOpenTopic(next.id)}>
            Next →
          </button>
        </div>
      </aside>
    </div>
  )
}
