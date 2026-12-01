import { useRef, useState } from 'react'
import { RESOURCES } from '../data/plan'
import { getState, replaceState, resetState, setState, today, updateSettings, useStore, type State } from '../lib/store'
import { WORK_HIDDEN_RESOURCES, useT } from '../lib/workMode'
import { toKey } from '../lib/dates'

export default function SettingsView() {
  const s = useStore((x) => x)
  const file = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const t = useT()
  const { workMode, blurOnLeave, idleBlurSec } = s.settings

  function exportJson() {
    const blob = new Blob([JSON.stringify(getState(), null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${workMode ? 'notes' : 'hld-prep'}-backup-${toKey(new Date())}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  async function importJson(f: File) {
    try {
      const data = JSON.parse(await f.text()) as State
      if (data.version !== 1 || typeof data.topics !== 'object') throw new Error('Not a backup from this app')
      replaceState(data)
      setMsg('Imported.')
    } catch (e) {
      setMsg(`Import failed: ${(e as Error).message}`)
    }
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">Data stays in this browser</div>
          <h1>Settings</h1>
        </div>
      </header>

      <section className="card">
        <div className="card-title">Privacy at work</div>
        <label className="check setting">
          <input type="checkbox" checked={workMode} onChange={(e) => updateSettings({ workMode: e.target.checked })} />
          <div>
            <div>Work mode</div>
            <div className="muted small">
              Looks like a plain engineering notes tool: neutral colours, tab title "Notes", a generic icon, a silent
              timer, and nothing on screen that hints at what it is for.
            </div>
          </div>
        </label>
        <label className="check setting">
          <input type="checkbox" checked={blurOnLeave} onChange={(e) => updateSettings({ blurOnLeave: e.target.checked })} />
          <div>
            <div>Blur when I switch away</div>
            <div className="muted small">The screen blurs as soon as you click another window or tab. Click to bring it back.</div>
          </div>
        </label>
        <div className="check setting">
          <span style={{ width: 16 }} />
          <div>
            <div>Blur when idle</div>
            <select
              value={idleBlurSec}
              onChange={(e) => updateSettings({ idleBlurSec: Number(e.target.value) })}
              style={{ width: 'auto', marginTop: 4 }}
            >
              <option value={0}>Off</option>
              <option value={30}>After 30 seconds</option>
              <option value={60}>After 1 minute</option>
              <option value={180}>After 3 minutes</option>
            </select>
          </div>
        </div>
        <div className="callout small">
          <b>Hide instantly:</b> press <kbd>`</kbd> (the key left of 1) or tap <kbd>Esc</kbd> twice. A dull design doc covers
          the screen and the tab title changes. Press the same key again to come back; your timer and typing are kept.
        </div>
      </section>

      <section className="card">
        <div className="card-title">Backup</div>
        <p className="muted small">
          Everything is saved in your browser's local storage. Export a backup now and then, or to move to another device.
        </p>
        <div className="row">
          <button className="btn primary" onClick={exportJson}>
            Export JSON
          </button>
          <button className="btn" onClick={() => file.current?.click()}>
            Import JSON
          </button>
          <input
            ref={file}
            type="file"
            accept="application/json"
            hidden
            onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])}
          />
          {msg && <span className="small muted">{msg}</span>}
        </div>
      </section>

      <section className="card">
        <div className="card-title">Pretend today is…</div>
        <p className="muted small">Preview any day of the plan. Leave empty to use the real date (now {today(s)}).</p>
        <div className="row">
          <input
            type="date"
            value={s.dateOverride ?? ''}
            onChange={(e) => setState((x) => ({ ...x, dateOverride: e.target.value || undefined }))}
          />
          {s.dateOverride && (
            <button className="btn ghost" onClick={() => setState((x) => ({ ...x, dateOverride: undefined }))}>
              Use real date
            </button>
          )}
        </div>
      </section>

      <section className="card">
        <div className="card-title">Resources</div>
        {RESOURCES.filter((r) => !workMode || !WORK_HIDDEN_RESOURCES.includes(r.label)).map((r) => (
          <div key={r.label} className="topic-row">
            <a href={r.url} target="_blank" rel="noreferrer">
              {r.label}
            </a>
            <span className="muted small">{r.note}</span>
          </div>
        ))}
      </section>

      <section className="card danger">
        <div className="card-title">Reset</div>
        <button
          className="btn danger"
          onClick={() => confirm(t('Delete all progress, notes, cards and mocks? Export a backup first.')) && resetState()}
        >
          Delete all data
        </button>
      </section>
    </div>
  )
}
