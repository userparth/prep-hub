import { useMemo } from 'react'
import { KIND_HELP, PLAN, PREP_ROUTINE, ROUTINE, SUNDAY_ROUTINE, type RoutineItem } from '../data/plan'
import { emptyDay, today, toggleCheck, updateDay, useStore } from '../lib/store'
import { dayContext, streak, totals } from '../lib/progress'
import { pretty } from '../lib/dates'
import Timer from './Timer'
import { useT, useWorkMode } from '../lib/workMode'

export default function TodayView({ onOpenTopic }: { onOpenTopic: (id: string) => void }) {
  const s = useStore((x) => x)
  const key = today(s)
  const t = useT()
  const work = useWorkMode()
  const ctx = useMemo(() => dayContext(s, key), [s, key])
  const tot = totals(s, key)
  const log = { ...emptyDay, ...s.days[key] }
  const routine: RoutineItem[] = ctx.phase === 'prep' ? PREP_ROUTINE : ctx.sunday ? SUNDAY_ROUTINE : ROUTINE
  const doneMinutes = routine.filter((r) => log.routine[r.id]).reduce((a, r) => a + r.minutes, 0)
  const plannedMinutes = routine.reduce((a, r) => a + r.minutes, 0)

  const phaseLabel =
    ctx.phase === 'before'
      ? `Starts ${pretty(PLAN.learningStart)}`
      : ctx.phase === 'after'
        ? 'Plan complete'
        : work
          ? ctx.phase === 'learning' ? `Concepts · ${ctx.week?.label}` : 'Case studies'
          : `Day ${ctx.dayNumber} of ${ctx.totalDays} · ${ctx.phase === 'learning' ? `Phase 1: Learning · ${ctx.week?.label}` : 'Phase 2: Interview prep'}`

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">{phaseLabel}</div>
          <h1>{pretty(key, { weekday: 'long', month: 'long', day: 'numeric' })}</h1>
        </div>
        <div className="stats-inline">
          {!work && <Stat label="Streak" value={`${streak(s, key)}d`} />}
          <Stat label="Today" value={`${log.minutes}m`} />
          <Stat label="Cards due" value={String(tot.due)} href="#review" />
        </div>
      </header>

      {ctx.week?.tight && (
        <div className="callout warn">Tight week: use 1.5-hour mornings to fit everything in.</div>
      )}

      <div className="grid-2">
        <section className="card focus-card">
          <div className="card-title">Today's focus</div>
          {ctx.phase === 'prep' && ctx.prepDay ? (
            <>
              <h2 className={ctx.prepDay.mock ? 'mock' : ''}>{t(ctx.prepDay.title)}</h2>
              <p className="muted">
                {t(
                  ctx.prepDay.mock
                    ? 'Full mock interview. Use the Mocks tab to time it and score yourself.'
                    : 'One timed 45-minute design, then 15 minutes comparing it with a reference answer.',
                )}
              </p>
              <div className="row">
                <a className="btn primary" href="#drills">
                  {t('Open mock timer')}
                </a>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={!!s.checks[`prep:${ctx.prepDay.date}`]}
                    onChange={() => toggleCheck(`prep:${ctx.prepDay!.date}`)}
                  />
                  Done
                </label>
              </div>
            </>
          ) : ctx.sunday && ctx.phase === 'learning' ? (
            <>
              <h2>Weekly review</h2>
              <p className="muted">{t("Review the week's notes, write new flashcards and a short post explaining one topic.")}</p>
              {ctx.focus && (
                <p className="muted small">
                  Next up: <a onClick={() => onOpenTopic(ctx.focus!.id)}>{ctx.focus.title}</a>
                </p>
              )}
            </>
          ) : ctx.focus ? (
            <>
              <div className="row">
                <span className={`kind kind-${ctx.focus.kind}`}>{ctx.focus.kind}</span>
                <span className="muted small">Week {ctx.focus.week}</span>
              </div>
              <h2>{ctx.focus.title}</h2>
              <p className="muted small">{KIND_HELP[ctx.focus.kind]}</p>
              <div className="row">
                <a className="btn primary" href={`#learn/${ctx.focus.id}`}>
                  Study the lesson
                </a>
                <button className="btn" onClick={() => onOpenTopic(ctx.focus!.id)}>
                  Notes & project log
                </button>
              </div>
              {ctx.behind.length > 0 && (
                <p className="callout warn small">
                  {ctx.behind.length} topic{ctx.behind.length > 1 ? 's' : ''} from earlier weeks still open — catch up first.
                </p>
              )}
            </>
          ) : (
            <h2>{ctx.phase === 'after' ? 'All done. Keep reviewing cards so it sticks.' : "This week's topics are done 🎉"}</h2>
          )}
        </section>

        <section className="card">
          <div className="card-title">Focus timer</div>
          <Timer
            presets={[
              { label: 'Deep hour', minutes: 60 },
              { label: '1.5 h', minutes: 90 },
              { label: 'Micro', minutes: 10 },
            ]}
            onLog={(m) => updateDay(key, (d) => ({ minutes: d.minutes + m }))}
          />
        </section>
      </div>

      <section className="card">
        <div className="card-head">
          <div className="card-title">{t(ctx.phase === 'prep' ? 'Prep routine' : ctx.sunday ? 'Sunday routine' : 'Daily routine')}</div>
          <div className="muted small">
            {doneMinutes} / {plannedMinutes} min
          </div>
        </div>
        <div className="progress">
          <div style={{ width: `${(doneMinutes / plannedMinutes) * 100}%` }} />
        </div>
        <div className="grid-2 tight">
          {(['morning', 'micro'] as const).map((block) => (
            <div key={block}>
              <div className="block-label">{block === 'morning' ? 'Morning deep hour (4:30–7:30)' : 'Micro slots through the day'}</div>
              {routine
                .filter((r) => r.block === block)
                .map((r) => (
                  <label key={r.id} className={`check routine ${log.routine[r.id] ? 'done' : ''}`}>
                    <input
                      type="checkbox"
                      checked={!!log.routine[r.id]}
                      onChange={() => updateDay(key, (d) => ({ routine: { ...d.routine, [r.id]: !d.routine[r.id] } }))}
                    />
                    <span>{t(r.label)}</span>
                    <span className="mins">{r.minutes}m</span>
                  </label>
                ))}
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <div className="card-title">Journal</div>
          <div className="row small">
            <span className="muted">Minutes logged</span>
            <input
              type="number"
              min={0}
              className="num"
              value={log.minutes}
              onChange={(e) => updateDay(key, () => ({ minutes: Math.max(0, Number(e.target.value) || 0) }))}
            />
          </div>
        </div>
        <textarea
          rows={4}
          placeholder="What clicked today? What's still fuzzy? What will you read in tomorrow's micro slots?"
          value={log.journal}
          onChange={(e) => updateDay(key, () => ({ journal: e.target.value }))}
        />
      </section>
    </div>
  )
}

function Stat({ label, value, href }: { label: string; value: string; href?: string }) {
  const inner = (
    <>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </>
  )
  return href ? (
    <a className="stat" href={href}>
      {inner}
    </a>
  ) : (
    <div className="stat">{inner}</div>
  )
}
