import { useCallback, useEffect, useRef, useState } from 'react'
import { REFRESH_INTERVAL_MS, REFRESH_SNOOZE_MS, REFRESH_WARNING_MS } from '../config'
import { RESTORE_KEY, useStore } from '../state/store'
import { tick, type RefreshState } from './refreshTimer'

/**
 * Reloads the page after REFRESH_INTERVAL_MS of *visible* time.
 * Never mid-read: the countdown waits for the book to close, then shows a
 * 30 s toast that can be snoozed. State goes to sessionStorage first.
 */
export function useAutoRefresh() {
  const state = useRef<RefreshState>({ remaining: REFRESH_INTERVAL_MS, warning: null })
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null)

  useEffect(() => {
    let last = performance.now()
    const id = setInterval(() => {
      const now = performance.now()
      const next = tick(
        state.current,
        { dt: now - last, hidden: document.hidden, reading: useStore.getState().mode !== 'shelf' },
        { warningMs: REFRESH_WARNING_MS },
      )
      last = now
      state.current = next
      if (next.reload) {
        sessionStorage.setItem(RESTORE_KEY, JSON.stringify(useStore.getState().snapshot()))
        location.reload()
        return
      }
      setSecondsLeft(next.warning === null ? null : Math.ceil(next.warning / 1000))
    }, 1000)
    return () => clearInterval(id)
  }, [])

  const snooze = useCallback(() => {
    state.current = { remaining: REFRESH_SNOOZE_MS, warning: null }
    setSecondsLeft(null)
  }, [])

  return { secondsLeft, snooze }
}
