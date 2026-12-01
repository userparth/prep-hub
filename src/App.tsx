import { useEffect, useState } from 'react'
import { today, useStore } from './lib/store'
import { totals } from './lib/progress'
import { pretty } from './lib/dates'
import TodayView from './views/Today'
import PlanView from './views/Plan'
import ReviewView from './views/Review'
import MocksView from './views/Mocks'
import ProgressView from './views/Progress'
import SettingsView from './views/Settings'
import TopicPanel from './views/TopicPanel'

const VIEWS = [
  { id: 'today', label: 'Today', icon: '☀' },
  { id: 'plan', label: 'Plan', icon: '▦' },
  { id: 'review', label: 'Review', icon: '⟳' },
  { id: 'mocks', label: 'Mocks', icon: '⏱' },
  { id: 'progress', label: 'Progress', icon: '↗' },
  { id: 'settings', label: 'Settings', icon: '⚙' },
] as const

type ViewId = (typeof VIEWS)[number]['id']

function readHash(): ViewId {
  const h = location.hash.replace('#', '') as ViewId
  return VIEWS.some((v) => v.id === h) ? h : 'today'
}

export default function App() {
  const [view, setView] = useState<ViewId>(readHash)
  const [openTopic, setOpenTopic] = useState<string | null>(null)
  const s = useStore((x) => x)
  const key = today(s)
  const due = totals(s, key).due

  useEffect(() => {
    const on = () => setView(readHash())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  return (
    <div className="app">
      <nav className="sidebar">
        <div className="brand">
          <span className="brand-mark">◆</span>
          <div>
            <div className="brand-name">HLD Prep Hub</div>
            <div className="brand-sub">{pretty(key)}</div>
          </div>
        </div>
        {VIEWS.map((v) => (
          <a key={v.id} href={`#${v.id}`} className={`nav-item ${view === v.id ? 'active' : ''}`}>
            <span className="nav-icon">{v.icon}</span>
            <span className="nav-label">{v.label}</span>
            {v.id === 'review' && due > 0 && <span className="badge">{due}</span>}
          </a>
        ))}
      </nav>
      <main className="main">
        {view === 'today' && <TodayView onOpenTopic={setOpenTopic} />}
        {view === 'plan' && <PlanView onOpenTopic={setOpenTopic} />}
        {view === 'review' && <ReviewView />}
        {view === 'mocks' && <MocksView />}
        {view === 'progress' && <ProgressView />}
        {view === 'settings' && <SettingsView />}
      </main>
      {openTopic && <TopicPanel key={openTopic} topicId={openTopic} onClose={() => setOpenTopic(null)} onOpenTopic={setOpenTopic} />}
    </div>
  )
}
