import { useState } from 'react'
import { PLAN, WEEKS } from '../data/plan'
import { setState, today, useStore, type RubricKey } from '../lib/store'
import { totals } from '../lib/progress'
import { fromKey, pretty, rangeKeys } from '../lib/dates'
import { useT } from '../lib/workMode'

const RUBRIC_LABELS: Record<RubricKey, string> = {
  requirements: 'Requirements',
  estimates: 'Estimates',
  hld: 'High-level design',
  deepDive: 'Deep dive',
  tradeoffs: 'Trade-offs',
  communication: 'Communication',
}

export default function ProgressView() {
  const s = useStore((x) => x)
  const key = today(s)
  const t = totals(s, key)
  const tr = useT()
  const days = rangeKeys(PLAN.learningStart, PLAN.prepEnd)

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">How it's going</div>
          <h1>Progress</h1>
        </div>
      </header>

      <div className="tiles">
        <Tile label="Topics done" value={`${t.topicsDone}/${t.topicsTotal}`} pct={t.topicsDone / t.topicsTotal} />
        <Tile label={tr('Prep days done')} value={`${t.prepDone}/${t.prepTotal}`} pct={t.prepDone / t.prepTotal} />
        <Tile
          label="Hours logged"
          value={`${(t.minutes / 60).toFixed(1)}h`}
          sub={`target so far ${(t.targetMinutes / 60).toFixed(0)}h`}
          pct={t.targetMinutes ? t.minutes / t.targetMinutes : 0}
        />
        <Tile label="Flashcards" value={String(t.cards)} sub={`${t.due} due`} />
        <Tile label={tr('Mocks')} value={String(s.mocks.length)} />
      </div>

      <section className="card">
        <div className="card-title">Daily minutes</div>
        <Heatmap days={days} minutes={(k) => s.days[k]?.minutes ?? 0} todayKey={key} />
      </section>

      <div className="grid-2">
        <section className="card">
          <div className="card-title">Hours: actual vs. plan</div>
          <Cumulative days={days} minutes={(k) => s.days[k]?.minutes ?? 0} todayKey={key} />
        </section>
        <section className="card">
          <div className="card-title">Topics by week</div>
          {WEEKS.map((w) => {
            const done = w.topics.filter((x) => s.topics[x.id]?.done).length
            return (
              <div key={w.number} className="bar-row">
                <span className="small">{w.label}</span>
                <div className="progress thin">
                  <div style={{ width: `${(done / w.topics.length) * 100}%` }} />
                </div>
                <span className="muted small">
                  {done}/{w.topics.length}
                </span>
              </div>
            )
          })}
        </section>
      </div>

      {s.mocks.length > 0 && (
        <section className="card">
          <div className="card-title">{tr('Mock scores')} by area (average of {s.mocks.length})</div>
          {(Object.keys(RUBRIC_LABELS) as RubricKey[])
            .map((k) => ({ k, v: s.mocks.reduce((a, m) => a + m.scores[k], 0) / s.mocks.length }))
            .sort((a, b) => a.v - b.v)
            .map(({ k, v }, i) => (
              <div key={k} className="bar-row">
                <span className="small">
                  {RUBRIC_LABELS[k]} {i === 0 && <span className="pill warn">Weakest</span>}
                </span>
                <div className="progress thin">
                  <div style={{ width: `${(v / 5) * 100}%` }} />
                </div>
                <span className="muted small">{v.toFixed(1)}</span>
              </div>
            ))}
        </section>
      )}

      <Posts />
    </div>
  )
}

function Tile({ label, value, sub, pct }: { label: string; value: string; sub?: string; pct?: number }) {
  return (
    <div className="card tile">
      <div className="stat-label">{label}</div>
      <div className="tile-value">{value}</div>
      {sub && <div className="muted small">{sub}</div>}
      {pct !== undefined && (
        <div className="progress thin">
          <div style={{ width: `${Math.min(1, pct) * 100}%` }} />
        </div>
      )}
    </div>
  )
}

function Heatmap({ days, minutes, todayKey }: { days: string[]; minutes: (k: string) => number; todayKey: string }) {
  // columns = weeks (Mon-start), rows = weekday
  const cell = 22
  const gap = 3
  const offset = (fromKey(days[0]).getDay() + 6) % 7
  const cols = Math.ceil((days.length + offset) / 7)
  const level = (m: number) => (m === 0 ? 0 : m < 30 ? 1 : m < 75 ? 2 : m < 120 ? 3 : 4)
  return (
    <div className="heatmap-wrap">
      <svg width={cols * (cell + gap) + 30} height={7 * (cell + gap) + 20}>
        {['Mon', 'Wed', 'Fri', 'Sun'].map((d, i) => (
          <text key={d} x={0} y={20 + [0, 2, 4, 6][i] * (cell + gap) + 12} className="hm-label">
            {d}
          </text>
        ))}
        {days.map((k, i) => {
          const idx = i + offset
          const x = 30 + Math.floor(idx / 7) * (cell + gap)
          const y = 20 + (idx % 7) * (cell + gap)
          const m = minutes(k)
          const first = fromKey(k).getDate() === 1 || i === 0
          return (
            <g key={k}>
              {first && (
                <text x={x} y={12} className="hm-label">
                  {pretty(k, { month: 'short' })}
                </text>
              )}
              <rect
                x={x}
                y={y}
                width={cell}
                height={cell}
                rx={3}
                className={`hm hm-${level(m)} ${k === todayKey ? 'hm-today' : ''} ${k > todayKey ? 'hm-future' : ''}`}
              >
                <title>
                  {pretty(k)}: {m} min
                </title>
              </rect>
            </g>
          )
        })}
      </svg>
      <div className="legend small muted">
        Less <span className="hm-swatch hm-0" /> <span className="hm-swatch hm-1" /> <span className="hm-swatch hm-2" />
        <span className="hm-swatch hm-3" /> <span className="hm-swatch hm-4" /> 2h+
      </div>
    </div>
  )
}

function Cumulative({ days, minutes, todayKey }: { days: string[]; minutes: (k: string) => number; todayKey: string }) {
  const prepLabel = useT()('Prep')
  const W = 480
  const H = 200
  const P = { l: 36, r: 12, t: 12, b: 24 }
  const maxH = (days.length * PLAN.dailyMinutesTarget) / 60
  const x = (i: number) => P.l + (i / (days.length - 1)) * (W - P.l - P.r)
  const y = (h: number) => H - P.b - (h / maxH) * (H - P.t - P.b)
  let acc = 0
  const actual: string[] = []
  days.forEach((k, i) => {
    if (k > todayKey) return
    acc += minutes(k) / 60
    actual.push(`${x(i)},${y(acc)}`)
  })
  const ticks = [0, 50, 100, 150].filter((v) => v <= maxH)
  const prepIdx = days.indexOf(PLAN.prepStart)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart">
      {ticks.map((v) => (
        <g key={v}>
          <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} className="grid" />
          <text x={P.l - 6} y={y(v) + 4} className="axis" textAnchor="end">
            {v}h
          </text>
        </g>
      ))}
      <line x1={x(prepIdx)} x2={x(prepIdx)} y1={P.t} y2={H - P.b} className="grid dashed" />
      <text x={x(prepIdx) + 4} y={P.t + 10} className="axis">
        {prepLabel}
      </text>
      <line x1={x(0)} y1={y(0)} x2={x(days.length - 1)} y2={y(maxH)} className="plan-line" />
      {actual.length > 0 && <polyline points={actual.join(' ')} className="actual-line" />}
      <text x={P.l} y={H - 6} className="axis">
        {pretty(days[0], { month: 'short', day: 'numeric' })}
      </text>
      <text x={W - P.r} y={H - 6} className="axis" textAnchor="end">
        {pretty(days[days.length - 1], { month: 'short', day: 'numeric' })}
      </text>
      <g className="chart-legend">
        <line x1={P.l + 20} x2={P.l + 36} y1={P.t + 22} y2={P.t + 22} className="actual-line" />
        <text x={P.l + 40} y={P.t + 26} className="axis">
          Actual
        </text>
        <line x1={P.l + 100} x2={P.l + 116} y1={P.t + 22} y2={P.t + 22} className="plan-line" />
        <text x={P.l + 120} y={P.t + 26} className="axis">
          Plan (2h/day)
        </text>
      </g>
    </svg>
  )
}

function Posts() {
  const s = useStore((x) => x)
  const tr = useT()
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  return (
    <section className="card">
      <div className="card-title">{tr('Posts published')} ({s.posts.length})</div>
      {s.posts.map((p) => (
        <div key={p.id} className="topic-row">
          <span className="date">{pretty(p.date, { month: 'short', day: 'numeric' })}</span>
          {p.url ? (
            <a href={p.url} target="_blank" rel="noreferrer">
              {p.title}
            </a>
          ) : (
            <span>{p.title}</span>
          )}
          <button className="icon-btn" onClick={() => setState((x) => ({ ...x, posts: x.posts.filter((y) => y.id !== p.id) }))}>
            ✕
          </button>
        </div>
      ))}
      <div className="row">
        <input placeholder={tr('Post title')} value={title} onChange={(e) => setTitle(e.target.value)} />
        <input placeholder={tr('URL (LinkedIn / blog)')} value={url} onChange={(e) => setUrl(e.target.value)} />
        <button
          className="btn"
          disabled={!title.trim()}
          onClick={() => {
            setState((x) => ({ ...x, posts: [{ id: crypto.randomUUID(), date: today(x), title: title.trim(), url: url.trim() }, ...x.posts] }))
            setTitle('')
            setUrl('')
          }}
        >
          Add
        </button>
      </div>
    </section>
  )
}
