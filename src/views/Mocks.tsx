import { useState } from 'react'
import { PREP_DAYS } from '../data/plan'
import { setState, today, updateDay, useStore, type Mock, type RubricKey } from '../lib/store'
import { pretty } from '../lib/dates'
import Timer from './Timer'
import { useT } from '../lib/workMode'

const RUBRIC: { key: RubricKey; label: string; hint: string }[] = [
  { key: 'requirements', label: 'Requirements', hint: 'Functional + non-functional, scope agreed' },
  { key: 'estimates', label: 'Estimates', hint: 'QPS, storage, bandwidth' },
  { key: 'hld', label: 'High-level design', hint: 'Components, data flow, APIs, data model' },
  { key: 'deepDive', label: 'Deep dive', hint: 'Bottlenecks, scaling the hard part' },
  { key: 'tradeoffs', label: 'Trade-offs', hint: 'Alternatives named and justified' },
  { key: 'communication', label: 'Communication', hint: 'Drove the session, clear, checked in' },
]

const STAGES = [
  { label: 'Requirements', min: 5 },
  { label: 'Estimates', min: 5 },
  { label: 'High-level design', min: 15 },
  { label: 'Deep dive', min: 15 },
  { label: 'Trade-offs & wrap-up', min: 5 },
]

const blankScores = (): Record<RubricKey, number> =>
  Object.fromEntries(RUBRIC.map((r) => [r.key, 3])) as Record<RubricKey, number>

export default function MocksView() {
  const s = useStore((x) => x)
  const key = today(s)
  const t = useT()
  const suggestion = t(PREP_DAYS.find((d) => d.date === key && !d.mock)?.title ?? '')
  const [problem, setProblem] = useState(suggestion)
  const [scores, setScores] = useState(blankScores)
  const [missed, setMissed] = useState('')
  const [minutes, setMinutes] = useState(45)

  const avg = (m: Mock) => Object.values(m.scores).reduce((a, b) => a + b, 0) / RUBRIC.length

  function save() {
    const mock: Mock = { id: crypto.randomUUID(), date: key, problem: problem.trim(), minutes, scores, missed }
    setState((x) => ({ ...x, mocks: [mock, ...x.mocks] }))
    updateDay(key, (d) => ({ minutes: d.minutes + minutes }))
    setProblem('')
    setScores(blankScores())
    setMissed('')
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">45-minute design + 15-minute comparison</div>
          <h1>{t('Mock interviews')}</h1>
        </div>
      </header>

      <div className="grid-2">
        <section className="card">
          <div className="card-title">Timer</div>
          <Timer
            presets={[
              { label: 'Design 45m', minutes: 45 },
              { label: 'Compare 15m', minutes: 15 },
              { label: 'Full 60m', minutes: 60 },
            ]}
            onLog={(m) => setMinutes(m)}
          />
          <div className="stages">
            {STAGES.map((st) => (
              <div key={st.label} className="stage" style={{ flex: st.min }}>
                <div className="stage-bar" />
                <div className="small">{st.label}</div>
                <div className="muted small">{st.min}m</div>
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <div className="card-title">Score this session</div>
          <label className="field">
            <span>Problem</span>
            <input list="problems" value={problem} placeholder="e.g. Design WhatsApp" onChange={(e) => setProblem(e.target.value)} />
            <datalist id="problems">
              {PREP_DAYS.filter((d) => !d.mock).map((d) => (
                <option key={d.date} value={t(d.title)} />
              ))}
            </datalist>
          </label>
          {RUBRIC.map((r) => (
            <div key={r.key} className="rubric-row">
              <div>
                <div>{r.label}</div>
                <div className="muted small">{r.hint}</div>
              </div>
              <div className="scale">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    className={`chip ${scores[r.key] === n ? 'on' : ''}`}
                    onClick={() => setScores({ ...scores, [r.key]: n })}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <label className="field">
            <span>What the reference answer had that you missed</span>
            <textarea rows={3} value={missed} onChange={(e) => setMissed(e.target.value)} />
          </label>
          <div className="row">
            <span className="muted small">Minutes</span>
            <input type="number" className="num" value={minutes} onChange={(e) => setMinutes(Number(e.target.value) || 0)} />
            <button className="btn primary" disabled={!problem.trim()} onClick={save}>
              Save session
            </button>
          </div>
        </section>
      </div>

      <section className="card">
        <div className="card-title">History ({s.mocks.length})</div>
        {s.mocks.length ? (
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Problem</th>
                {RUBRIC.map((r) => (
                  <th key={r.key} className="num-col" title={r.label}>
                    {r.label.split(' ')[0].slice(0, 6)}
                  </th>
                ))}
                <th className="num-col">Avg</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {s.mocks.map((m) => (
                <tr key={m.id}>
                  <td className="small">{pretty(m.date, { month: 'short', day: 'numeric' })}</td>
                  <td>
                    {m.problem}
                    {m.missed && <div className="muted small">Missed: {m.missed}</div>}
                  </td>
                  {RUBRIC.map((r) => (
                    <td key={r.key} className={`num-col score-${m.scores[r.key]}`}>
                      {m.scores[r.key]}
                    </td>
                  ))}
                  <td className="num-col">
                    <b>{avg(m).toFixed(1)}</b>
                  </td>
                  <td>
                    <button
                      className="icon-btn"
                      onClick={() => setState((x) => ({ ...x, mocks: x.mocks.filter((y) => y.id !== m.id) }))}
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="muted">No sessions yet. Your weakest rubric area shows up here once you log a few.</p>
        )}
      </section>
    </div>
  )
}
