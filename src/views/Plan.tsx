import { useState } from 'react'
import { PLAN, PREP_DAYS, WEEKS } from '../data/plan'
import { hasNotes, today, toggleCheck, updateTopic, useStore } from '../lib/store'
import { pretty } from '../lib/dates'
import { useT, useWorkMode } from '../lib/workMode'

export default function PlanView({ onOpenTopic }: { onOpenTopic: (id: string) => void }) {
  const s = useStore((x) => x)
  const key = today(s)
  const currentWeek = WEEKS.find((w) => key >= w.start && key <= w.end)?.number
  const t = useT()
  const work = useWorkMode()
  const [filter, setFilter] = useState<'all' | 'open' | 'R' | 'N'>('all')

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">
            {pretty(PLAN.learningStart)} – {pretty(PLAN.prepEnd)}
          </div>
          <h1>{t(PLAN.title)}</h1>
        </div>
        <div className="row">
          {(['all', 'open', 'R', 'N'] as const).map((f) => (
            <button key={f} className={`chip ${filter === f ? 'on' : ''}`} onClick={() => setFilter(f)}>
              {f === 'all' ? 'All' : f === 'open' ? 'Open' : f === 'R' ? 'Revisit' : 'New'}
            </button>
          ))}
        </div>
      </header>

      {!work && <section className="card goals">
        <ol>
          {PLAN.goals.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ol>
        <p className="muted small">
          <b>Project:</b> {PLAN.project}
        </p>
      </section>}

      <h2 className="section-title">{t('Phase 1 · Learning')}</h2>
      <div className="weeks">
        {WEEKS.map((w) => {
          const done = w.topics.filter((t) => s.topics[t.id]?.done).length
          const topics = w.topics.filter((t) =>
            filter === 'all' ? true : filter === 'open' ? !s.topics[t.id]?.done : t.kind === filter,
          )
          if (!topics.length && filter !== 'all') return null
          return (
            <section key={w.number} className={`card week ${currentWeek === w.number ? 'current' : ''}`}>
              <div className="card-head">
                <div>
                  <div className="card-title">
                    {w.label} {currentWeek === w.number && <span className="pill">This week</span>}
                    {w.tight && <span className="pill warn">Tight</span>}
                  </div>
                  <div className="muted small">
                    {pretty(w.start, { month: 'short', day: 'numeric' })} – {pretty(w.end, { month: 'short', day: 'numeric' })}
                  </div>
                </div>
                <div className="muted small">
                  {done}/{w.topics.length}
                </div>
              </div>
              <div className="progress thin">
                <div style={{ width: `${(done / w.topics.length) * 100}%` }} />
              </div>
              {topics.map((t) => {
                const st = s.topics[t.id]
                return (
                  <div key={t.id} className={`topic-row ${st?.done ? 'done' : ''}`}>
                    <input
                      type="checkbox"
                      checked={!!st?.done}
                      onChange={() => updateTopic(t.id, { done: !st?.done, doneOn: !st?.done ? key : undefined })}
                    />
                    <span className={`kind kind-${t.kind}`}>{t.kind}</span>
                    <a className="topic-title" href={`#learn/${t.id}`}>
                      {t.title}
                    </a>
                    <span className="topic-meta">
                      <button className="icon-btn" title="My notes" onClick={() => onOpenTopic(t.id)}>
                        Notes
                      </button>
                      {hasNotes(st) && <span title="Has notes">✎</span>}
                      {st?.projectLog && <span title="Built into project">⚒</span>}
                      {s.cards.some((c) => c.topicId === t.id) && <span title="Has flashcards">▤</span>}
                    </span>
                  </div>
                )
              })}
              {filter === 'all' &&
                w.extras.map((x) => {
                  const id = `extra:${w.number}:${x}`
                  return (
                    <label key={id} className={`topic-row extra ${s.checks[id] ? 'done' : ''}`}>
                      <input type="checkbox" checked={!!s.checks[id]} onChange={() => toggleCheck(id)} />
                      <span className="muted">{t(x)}</span>
                    </label>
                  )
                })}
            </section>
          )
        })}
      </div>

      <h2 className="section-title">{t('Phase 2 · Interview prep')}</h2>
      <section className="card">
        <p className="muted small">
          Each day: one timed 45-minute design, then 15 minutes comparing it with a reference answer. Micro slots go to
          reference solutions, flashcards and notes.
        </p>
        {PREP_DAYS.map((d) => {
          const id = `prep:${d.date}`
          return (
            <label key={d.date} className={`topic-row ${s.checks[id] ? 'done' : ''} ${d.date === key ? 'today' : ''}`}>
              <input type="checkbox" checked={!!s.checks[id]} onChange={() => toggleCheck(id)} />
              <span className="date">{pretty(d.date, { month: 'short', day: 'numeric' })}</span>
              <span className={d.mock ? 'mock' : ''}>{t(d.title)}</span>
            </label>
          )
        })}
      </section>
    </div>
  )
}
