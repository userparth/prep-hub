import { useEffect, useState } from 'react'
import { ALL_TOPICS, KIND_HELP, WEEKS } from '../data/plan'
import { LESSONS } from '../content'
import { SOURCES, type Source } from '../content/sources'
import { setState, today, updateTopic, useStore } from '../lib/store'
import { newCard } from '../lib/srs'
import { useT } from '../lib/workMode'
import Diagram from './Diagram'
import Md from './Md'

const lessonHref = (topicId: string) => `#learn/${topicId}`

export default function LearnView({ topicId, onOpenNotes }: { topicId?: string; onOpenNotes: (id: string) => void }) {
  const s = useStore((x) => x)
  const key = today(s)
  const firstOpen = ALL_TOPICS.find((t) => !s.topics[t.id]?.done) ?? ALL_TOPICS[0]
  const current = ALL_TOPICS.find((t) => t.id === topicId) ?? firstOpen
  const ready = Object.keys(LESSONS).length

  return (
    <div className="learn">
      <aside className="learn-nav">
        <div className="learn-nav-head">
          <div className="card-title">Lessons</div>
          <div className="muted small">
            {ready}/{ALL_TOPICS.length} written
          </div>
        </div>
        {WEEKS.map((w) => (
          <div key={w.number}>
            <div className="block-label">{w.label}</div>
            {w.topics.map((t) => (
              <a
                key={t.id}
                href={lessonHref(t.id)}
                className={`learn-link ${t.id === current.id ? 'active' : ''} ${LESSONS[t.id] ? '' : 'pending'}`}
              >
                <span className={`dot ${s.topics[t.id]?.done ? 'done' : ''}`} />
                <span>{t.title}</span>
              </a>
            ))}
          </div>
        ))}
      </aside>
      <LessonPage key={current.id} topicId={current.id} todayKey={key} onOpenNotes={onOpenNotes} />
    </div>
  )
}

function LessonPage({ topicId, todayKey, onOpenNotes }: { topicId: string; todayKey: string; onOpenNotes: (id: string) => void }) {
  const s = useStore((x) => x)
  const t = useT()
  const topic = ALL_TOPICS.find((x) => x.id === topicId)!
  const lesson = LESSONS[topicId]
  const done = !!s.topics[topicId]?.done
  const [shown, setShown] = useState<Record<number, boolean>>({})
  const idx = ALL_TOPICS.indexOf(topic)
  const prev = ALL_TOPICS[idx - 1]
  const next = ALL_TOPICS[idx + 1]

  useEffect(() => {
    document.querySelector('.learn-page')?.scrollTo(0, 0)
    window.scrollTo(0, 0)
  }, [topicId])

  const existing = new Set(s.cards.filter((c) => c.topicId === topicId).map((c) => c.front))
  const toAdd = lesson?.practice.filter((p) => !existing.has(p.q)) ?? []

  function addCards() {
    setState((x) => ({ ...x, cards: [...x.cards, ...toAdd.map((p) => newCard(p.q, p.a, todayKey, topicId))] }))
  }

  return (
    <article className="learn-page">
      <header className="lesson-head">
        <div className="row">
          <span className={`kind kind-${topic.kind}`}>{topic.kind}</span>
          <span className="muted small">Week {topic.week}</span>
          {done && <span className="pill">Done</span>}
        </div>
        <h1>{topic.title}</h1>
        <p className="muted small">{KIND_HELP[topic.kind]}</p>
      </header>

      {!lesson ? (
        <section className="card empty">
          <h2>Lesson not written yet</h2>
          <p className="muted">This topic's lesson will appear here once it is added to the app.</p>
        </section>
      ) : (
        <>
          <nav className="lesson-toc small">
            {['Overview', 'Infographic', 'Example', 'Inside', 'Trade-offs', 'Practice', 'Build it', 'Sources'].map((h) => (
              <a key={h} onClick={() => document.getElementById(`sec-${h}`)?.scrollIntoView({ behavior: 'smooth' })}>
                {h}
              </a>
            ))}
          </nav>

          <section id="sec-Overview" className="card lesson-summary">
            <div className="card-title">Overview</div>
            <Md text={lesson.summary} />
          </section>

          <section id="sec-Infographic" className="card">
            <div className="card-title">Infographic</div>
            {lesson.diagrams.map((d, i) => (
              <Diagram key={i} spec={d} />
            ))}
          </section>

          <section id="sec-Example" className="card">
            <div className="card-title">Example · {lesson.example.title}</div>
            <Md text={lesson.example.body} />
          </section>

          <section id="sec-Inside" className="card">
            <div className="card-title">How it works inside</div>
            {lesson.internals.map((sec) => (
              <div key={sec.heading} className="internal">
                <h3>{sec.heading}</h3>
                <Md text={sec.body} />
              </div>
            ))}
          </section>

          <section id="sec-Trade-offs" className="card">
            <div className="card-title">Trade-offs</div>
            <Md text={lesson.tradeoffs.map((x) => `- ${x}`).join('\n')} />
          </section>

          <section id="sec-Practice" className="card">
            <div className="card-head">
              <div className="card-title">Practice ({lesson.practice.length})</div>
              <button className="btn" disabled={!toAdd.length} onClick={addCards}>
                {toAdd.length ? `Add ${toAdd.length} to flashcards` : 'All in flashcards'}
              </button>
            </div>
            {lesson.practice.map((p, i) => (
              <div key={i} className="practice">
                <div className="practice-q">
                  <span className="muted">Q{i + 1}.</span> <Md text={p.q} />
                </div>
                {shown[i] ? (
                  <div className="practice-a">
                    <Md text={p.a} />
                  </div>
                ) : (
                  <button className="btn ghost small" onClick={() => setShown({ ...shown, [i]: true })}>
                    Think first, then show answer
                  </button>
                )}
              </div>
            ))}
          </section>

          <section id="sec-Build it" className="card">
            <div className="card-title">Build it into the chat project</div>
            <Md text={lesson.exercise} />
            <div className="row">
              <button className="btn" onClick={() => onOpenNotes(topicId)}>
                Open my notes & project log
              </button>
            </div>
          </section>

          <section id="sec-Sources" className="card">
            <div className="card-title">Sources & further reading</div>
            <ol className="sources">
              {lesson.sources.map((c, i) => {
                const src: Source = SOURCES[c.source]
                return (
                  <li key={i}>
                    <span className="src-title">{t(src.title)}</span>
                    <span className="muted">
                      {' '}
                      · {src.by}, {src.year}
                      {c.at && <> · {c.at}</>}
                    </span>
                    {src.url && (
                      <>
                        {' '}
                        <a href={src.url} target="_blank" rel="noreferrer">
                          link ↗
                        </a>
                      </>
                    )}
                  </li>
                )
              })}
            </ol>
            <p className="muted small">
              Lesson text is written for this app in its own words; the sources are where to read the full treatment.
            </p>
          </section>
        </>
      )}

      <footer className="lesson-foot">
        {prev ? (
          <a className="btn ghost" href={lessonHref(prev.id)}>
            ← {prev.title}
          </a>
        ) : (
          <span />
        )}
        <button
          className={`btn ${done ? '' : 'primary'}`}
          onClick={() => updateTopic(topicId, { done: !done, doneOn: !done ? todayKey : undefined })}
        >
          {done ? 'Mark not done' : 'Mark done'}
        </button>
        {next ? (
          <a className="btn ghost" href={lessonHref(next.id)}>
            {next.title} →
          </a>
        ) : (
          <span />
        )}
      </footer>
    </article>
  )
}
