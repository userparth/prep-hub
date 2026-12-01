import { useEffect, useMemo, useState } from 'react'
import { ALL_TOPICS } from '../data/plan'
import { setState, today, updateDay, useStore } from '../lib/store'
import { newCard, previewInterval, schedule, type Grade } from '../lib/srs'
import { pretty } from '../lib/dates'

const GRADES: { g: Grade; label: string; key: string }[] = [
  { g: 'again', label: 'Again', key: '1' },
  { g: 'hard', label: 'Hard', key: '2' },
  { g: 'good', label: 'Good', key: '3' },
  { g: 'easy', label: 'Easy', key: '4' },
]

export default function ReviewView() {
  const s = useStore((x) => x)
  const key = today(s)
  const due = useMemo(() => s.cards.filter((c) => c.due <= key).sort((a, b) => a.due.localeCompare(b.due)), [s.cards, key])
  const [revealed, setRevealed] = useState(false)
  const [reviewed, setReviewed] = useState(0)
  const [tab, setTab] = useState<'review' | 'browse'>('review')
  const card = due[0]

  function grade(g: Grade) {
    if (!card) return
    setState((x) => ({ ...x, cards: x.cards.map((c) => (c.id === card.id ? schedule(c, g, key) : c)) }))
    setRevealed(false)
    setReviewed((n) => n + 1)
    if (due.length === 1) updateDay(key, (d) => ({ routine: { ...d.routine, 'u-review': true } }))
  }

  useEffect(() => {
    if (tab !== 'review') return
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName.match(/INPUT|TEXTAREA|SELECT/)) return
      if (e.key === ' ') {
        e.preventDefault()
        setRevealed(true)
      }
      const g = GRADES.find((x) => x.key === e.key)
      if (g && revealed) grade(g.g)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">Spaced repetition</div>
          <h1>Review</h1>
        </div>
        <div className="row">
          <button className={`chip ${tab === 'review' ? 'on' : ''}`} onClick={() => setTab('review')}>
            Review ({due.length})
          </button>
          <button className={`chip ${tab === 'browse' ? 'on' : ''}`} onClick={() => setTab('browse')}>
            All cards ({s.cards.length})
          </button>
        </div>
      </header>

      {tab === 'review' && (
        <>
          {card ? (
            <section className="card flash">
              <div className="muted small">
                {ALL_TOPICS.find((t) => t.id === card.topicId)?.title ?? 'General'} · {due.length} left
                {reviewed > 0 && ` · ${reviewed} reviewed`}
              </div>
              <div className="flash-front">{card.front}</div>
              {revealed ? (
                <>
                  <div className="flash-back">{card.back}</div>
                  <div className="grades">
                    {GRADES.map(({ g, label, key: k }) => (
                      <button key={g} className={`btn grade-${g}`} onClick={() => grade(g)}>
                        {label}
                        <span className="small">
                          {previewInterval(card, g, key)} · {k}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <button className="btn primary" onClick={() => setRevealed(true)}>
                  Show answer <span className="small">(space)</span>
                </button>
              )}
            </section>
          ) : (
            <section className="card empty">
              <h2>Nothing due {reviewed > 0 ? '— nice work' : ''}</h2>
              <p className="muted">
                {s.cards.length
                  ? `Next card due ${pretty(s.cards.map((c) => c.due).sort()[0])}.`
                  : 'Add cards from a topic (Plan → open a topic) or below.'}
              </p>
            </section>
          )}
          <AddCard />
        </>
      )}

      {tab === 'browse' && <Browse />}
    </div>
  )
}

function AddCard() {
  const s = useStore((x) => x)
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')
  const [topicId, setTopicId] = useState('')
  function add() {
    setState((x) => ({ ...x, cards: [...x.cards, newCard(front.trim(), back.trim(), today(s), topicId || undefined)] }))
    setFront('')
    setBack('')
  }
  return (
    <section className="card">
      <div className="card-title">Quick add</div>
      <div className="field">
        <select value={topicId} onChange={(e) => setTopicId(e.target.value)}>
          <option value="">General</option>
          {ALL_TOPICS.map((t) => (
            <option key={t.id} value={t.id}>
              W{t.week} · {t.title}
            </option>
          ))}
        </select>
        <input placeholder="Question" value={front} onChange={(e) => setFront(e.target.value)} />
        <textarea rows={2} placeholder="Answer" value={back} onChange={(e) => setBack(e.target.value)} />
        <button className="btn" disabled={!front.trim() || !back.trim()} onClick={add}>
          Add card
        </button>
      </div>
    </section>
  )
}

function Browse() {
  const s = useStore((x) => x)
  const [q, setQ] = useState('')
  const list = s.cards.filter((c) => (c.front + c.back).toLowerCase().includes(q.toLowerCase()))
  return (
    <section className="card">
      <input placeholder="Search cards…" value={q} onChange={(e) => setQ(e.target.value)} />
      <table className="table">
        <thead>
          <tr>
            <th>Question</th>
            <th>Topic</th>
            <th>Due</th>
            <th>Interval</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {list.map((c) => (
            <tr key={c.id}>
              <td>
                <b>{c.front}</b>
                <div className="muted small">{c.back}</div>
              </td>
              <td className="small">{ALL_TOPICS.find((t) => t.id === c.topicId)?.title ?? 'General'}</td>
              <td className="small">{pretty(c.due, { month: 'short', day: 'numeric' })}</td>
              <td className="small">{c.interval}d</td>
              <td>
                <button
                  className="icon-btn"
                  title="Delete"
                  onClick={() => setState((x) => ({ ...x, cards: x.cards.filter((y) => y.id !== c.id) }))}
                >
                  ✕
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!list.length && <p className="muted">No cards.</p>}
    </section>
  )
}
