import { useEffect, useRef, useState } from 'react'
import { useStore } from './store'

const ICON_NORMAL = '/favicon.svg'
// plain grey document icon, the kind every docs tool uses
const ICON_WORK =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M8 3h11l6 6v20H8z" fill="#9aa3af"/><path d="M19 3v6h6" fill="#d1d5db"/><path d="M11 15h11M11 19h11M11 23h7" stroke="#fff" stroke-width="2"/></svg>',
  )

function isTyping(e: KeyboardEvent) {
  const el = e.target as HTMLElement
  return /INPUT|TEXTAREA|SELECT/.test(el.tagName) || el.isContentEditable
}

/**
 * Hide key, decoy screen, blur on leave / idle, and a neutral tab title + icon in work mode.
 * Hide: press ` (backtick) when not typing, or Esc twice quickly anywhere.
 */
export function usePrivacy() {
  const { workMode, blurOnLeave, idleBlurSec } = useStore((s) => s.settings)
  const [hidden, setHidden] = useState(false)
  const [blurred, setBlurred] = useState(false)
  const lastEsc = useRef(0)

  // tab title + favicon
  useEffect(() => {
    document.title = hidden ? 'Messaging service – design notes' : workMode ? 'Notes' : 'HLD Prep Hub'
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
    if (!link) {
      link = document.createElement('link')
      link.rel = 'icon'
      document.head.appendChild(link)
    }
    link.href = workMode || hidden ? ICON_WORK : ICON_NORMAL
  }, [workMode, hidden])

  // hide key
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '`' && !isTyping(e) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault()
        setHidden((h) => !h)
        return
      }
      if (e.key === 'Escape') {
        const now = Date.now()
        if (now - lastEsc.current < 450) {
          setHidden((h) => !h)
          lastEsc.current = 0
        } else lastEsc.current = now
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // blur when the window loses focus or the tab is hidden
  useEffect(() => {
    if (!blurOnLeave) return
    const away = () => setBlurred(true)
    const back = () => setBlurred(false)
    const vis = () => (document.hidden ? away() : undefined)
    window.addEventListener('blur', away)
    window.addEventListener('focus', back)
    document.addEventListener('visibilitychange', vis)
    return () => {
      window.removeEventListener('blur', away)
      window.removeEventListener('focus', back)
      document.removeEventListener('visibilitychange', vis)
    }
  }, [blurOnLeave])

  // blur after idle
  useEffect(() => {
    if (!idleBlurSec) return
    let t = setTimeout(() => setBlurred(true), idleBlurSec * 1000)
    const reset = () => {
      clearTimeout(t)
      t = setTimeout(() => setBlurred(true), idleBlurSec * 1000)
    }
    const events = ['mousemove', 'keydown', 'mousedown', 'wheel', 'touchstart'] as const
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }))
    return () => {
      clearTimeout(t)
      events.forEach((ev) => window.removeEventListener(ev, reset))
    }
  }, [idleBlurSec])

  return { hidden, setHidden, blurred, setBlurred }
}

