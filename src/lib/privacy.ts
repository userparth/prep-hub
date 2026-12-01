import { useEffect, useRef, useState } from 'react'
import { useStore } from './store'

// public/favicon.svg is a plain grey document icon, so the page never shows anything
// revealing before the app loads. Normal mode swaps in the app's own mark.
const ICON_WORK = '/favicon.svg'
const ICON_NORMAL =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M16 2l14 14-14 14L2 16z" fill="#4f46e5"/></svg>',
  )

// Read by the inline script in index.html too, so keep the key in sync.
const HIDE_KEY = 'hld-prep-hub:hidden'
export const DECOY_TITLE = 'Messaging service – design notes'

function isTyping(e: KeyboardEvent) {
  const el = e.target as HTMLElement
  if (el instanceof HTMLInputElement) return !['checkbox', 'radio', 'button', 'submit', 'range'].includes(el.type)
  return el.tagName === 'TEXTAREA' || el.isContentEditable
}

/**
 * Hide key, decoy screen, blur on leave / idle, and a neutral tab title + icon in work mode.
 * Hide: press ` (backtick) when not typing, or Esc twice quickly anywhere.
 */
export function usePrivacy() {
  const { workMode, blurOnLeave, idleBlurSec } = useStore((s) => s.settings)
  // remembered across refreshes, so a reload never reveals the app while it is hidden
  const [hidden, setHidden] = useState(() => localStorage.getItem(HIDE_KEY) === '1')
  const [blurred, setBlurred] = useState(false)
  const lastEsc = useRef(0)

  useEffect(() => {
    if (hidden) localStorage.setItem(HIDE_KEY, '1')
    else localStorage.removeItem(HIDE_KEY)
  }, [hidden])

  // tab title + favicon
  useEffect(() => {
    document.title = hidden ? DECOY_TITLE : workMode ? 'Notes' : 'HLD Prep Hub'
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

