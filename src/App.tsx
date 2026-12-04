import { useEffect, useState } from 'react'
import { today, updateSettings, useStore } from './lib/store'
import { useT } from './lib/workMode'
import { usePrivacy } from './lib/privacy'
import { Decoy } from './views/Decoy'
import { totals } from './lib/progress'
import { pretty } from './lib/dates'
import TodayView from './views/Today'
import PlanView from './views/Plan'
import ReviewView from './views/Review'
import MocksView from './views/Mocks'
import ProgressView from './views/Progress'
import SettingsView from './views/Settings'
import TopicPanel from './views/TopicPanel'
import LearnView from './views/Learn'

const VIEWS = [
  { id: 'today', label: 'Today', icon: '☀' },
  { id: 'learn', label: 'Learn', icon: '◇' },
  { id: 'plan', label: 'Plan', icon: '▦' },
  { id: 'review', label: 'Review', icon: '⟳' },
  { id: 'drills', label: 'Mocks', icon: '⏱' },
  { id: 'progress', label: 'Progress', icon: '↗' },
  { id: 'settings', label: 'Settings', icon: '⚙' },
] as const

type ViewId = (typeof VIEWS)[number]['id']

function readHash(): ViewId {
  const raw = location.hash.replace('#', '').split('/')[0]
  if (raw === 'mocks') history.replaceState(null, '', '#drills') // old link, keep the URL neutral
  const h = (raw === 'mocks' ? 'drills' : raw) as ViewId
  return VIEWS.some((v) => v.id === h) ? h : 'today'
}

export default function App() {
  const [view, setView] = useState<ViewId>(readHash)
  const [param, setParam] = useState(() => location.hash.split('/')[1])
  const [openTopic, setOpenTopic] = useState<string | null>(null)
  const s = useStore((x) => x)
  const key = today(s)
  const due = totals(s, key).due
  const t = useT()
  const work = s.settings.workMode
  const { hidden, setHidden, blurred, setBlurred } = usePrivacy()

  useEffect(() => {
    const on = () => {
      setView(readHash())
      setParam(location.hash.split('/')[1])
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  return (
    <>
    {hidden && <Decoy onExit={() => setHidden(false)} />}
    <div className={`app ${work ? 'work' : ''} ${blurred ? 'blurred' : ''} ${hidden ? 'is-hidden' : ''}`}>
      <nav className="sidebar">
        <div className="brand">
          <span className="brand-mark">◆</span>
          <div>
            <div className="brand-name">{t('HLD Prep Hub')}</div>
            <div className="brand-sub">{pretty(key)}</div>
          </div>
        </div>
        {VIEWS.map((v) => (
          <a key={v.id} href={`#${v.id}`} className={`nav-item ${view === v.id ? 'active' : ''}`}>
            <span className="nav-icon">{v.icon}</span>
            <span className="nav-label">{t(v.label)}</span>
            {v.id === 'review' && due > 0 && <span className="badge">{due}</span>}
          </a>
        ))}
        <div className="sidebar-foot">
          <button className="nav-item" onClick={() => setHidden(true)} title="Hide now (` or Esc Esc)">
            <span className="nav-icon">◐</span>
            <span className="nav-label">Hide</span>
            <kbd>`</kbd>
          </button>
          <label className="nav-item switch" title="Neutral look, no interview wording, silent timer">
            <input type="checkbox" checked={work} onChange={(e) => updateSettings({ workMode: e.target.checked })} />
            <span className="nav-label">Work mode</span>
          </label>
        </div>
      </nav>
      <main className="main">
        {view === 'today' && <TodayView onOpenTopic={setOpenTopic} />}
        {view === 'learn' && <LearnView topicId={param} onOpenNotes={setOpenTopic} />}
        {view === 'plan' && <PlanView onOpenTopic={setOpenTopic} />}
        {view === 'review' && <ReviewView />}
        {view === 'drills' && <MocksView />}
        {view === 'progress' && <ProgressView />}
        {view === 'settings' && <SettingsView />}
      </main>
      {blurred && (
        <button className="privacy-veil" onClick={() => setBlurred(false)} aria-label="Show">
          <span>Click to show</span>
        </button>
      )}
      {openTopic && <TopicPanel key={openTopic} topicId={openTopic} onClose={() => setOpenTopic(null)} onOpenTopic={setOpenTopic} />}
    </div>
    </>
  )
}
