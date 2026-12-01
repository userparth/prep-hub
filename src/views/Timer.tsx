import { useEffect, useRef, useState } from 'react'
import { useWorkMode } from '../lib/workMode'

function beep() {
  try {
    const ctx = new AudioContext()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.frequency.value = 880
    gain.gain.setValueAtTime(0.2, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.2)
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 1.2)
  } catch {
    /* audio not available */
  }
}

interface Props {
  presets: { label: string; minutes: number }[]
  onLog?: (minutes: number) => void
  compact?: boolean
}

// Countdown timer. When it finishes or you stop it, the elapsed minutes go to onLog.
export default function Timer({ presets, onLog, compact }: Props) {
  const silent = useWorkMode()
  const [target, setTarget] = useState(presets[0].minutes * 60)
  const [elapsed, setElapsed] = useState(0)
  const [running, setRunning] = useState(false)
  const startedAt = useRef(0)
  const base = useRef(0)

  useEffect(() => {
    if (!running) return
    const id = setInterval(() => {
      const e = base.current + Math.floor((Date.now() - startedAt.current) / 1000)
      setElapsed(e)
      if (e >= target) {
        setRunning(false)
        finish(e)
        if (!silent) {
          beep()
          if ('Notification' in window && Notification.permission === 'granted') new Notification('Time is up')
        }
      }
    }, 250)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, target, silent])

  function start() {
    if (!silent && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission()
    startedAt.current = Date.now()
    base.current = elapsed
    setRunning(true)
  }
  function pause() {
    setRunning(false)
  }
  function finish(e = elapsed) {
    const mins = Math.round(e / 60)
    if (mins > 0) onLog?.(mins)
    setElapsed(0)
    base.current = 0
  }
  function stop() {
    setRunning(false)
    finish()
  }

  const left = Math.max(0, target - elapsed)
  const mm = String(Math.floor(left / 60)).padStart(2, '0')
  const ss = String(left % 60).padStart(2, '0')
  const pct = target ? elapsed / target : 0

  return (
    <div className={`timer ${compact ? 'compact' : ''}`}>
      <div className="timer-presets">
        {presets.map((p) => (
          <button
            key={p.label}
            className={`chip ${target === p.minutes * 60 ? 'on' : ''}`}
            disabled={running || elapsed > 0}
            onClick={() => setTarget(p.minutes * 60)}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="timer-face">
        <svg viewBox="0 0 100 100" className="timer-ring">
          <circle cx="50" cy="50" r="44" className="ring-bg" />
          <circle
            cx="50"
            cy="50"
            r="44"
            className="ring-fg"
            strokeDasharray={`${pct * 276.5} 276.5`}
            transform="rotate(-90 50 50)"
          />
        </svg>
        <div className="timer-text">
          {mm}:{ss}
        </div>
      </div>
      <div className="row center">
        {!running ? (
          <button className="btn primary" onClick={start}>
            {elapsed > 0 ? 'Resume' : 'Start'}
          </button>
        ) : (
          <button className="btn" onClick={pause}>
            Pause
          </button>
        )}
        {(running || elapsed > 0) && (
          <button className="btn ghost" onClick={stop}>
            Stop {onLog ? '& log' : ''}
          </button>
        )}
      </div>
    </div>
  )
}
