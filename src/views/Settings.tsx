import { useRef, useState } from 'react'
import { RESOURCES } from '../data/plan'
import { getState, replaceState, resetState, setState, today, useStore, type State } from '../lib/store'
import { toKey } from '../lib/dates'

export default function SettingsView() {
  const s = useStore((x) => x)
  const file = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')

  function exportJson() {
    const blob = new Blob([JSON.stringify(getState(), null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `hld-prep-backup-${toKey(new Date())}.json`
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
        {RESOURCES.map((r) => (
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
          onClick={() => confirm('Delete all progress, notes, cards and mocks? Export a backup first.') && resetState()}
        >
          Delete all data
        </button>
      </section>
    </div>
  )
}
