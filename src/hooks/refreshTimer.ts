/** Pure state machine behind useAutoRefresh, kept separate so it can be tested without a DOM. */
export interface RefreshState {
  /** visible ms left until the hour is up */
  remaining: number
  /** ms left on the warning toast, or null when no toast is showing */
  warning: number | null
}

export interface Tick {
  dt: number
  hidden: boolean
  reading: boolean
}

export interface RefreshConfig {
  warningMs: number
}

export function tick(s: RefreshState, t: Tick, cfg: RefreshConfig): RefreshState & { reload: boolean } {
  // throttled timers in background tabs can report huge gaps; never count them
  const dt = Math.min(t.dt, 2000)
  if (t.hidden) return { ...s, reload: false }
  if (s.warning !== null) {
    if (t.reading) return { remaining: 0, warning: null, reload: false } // opened a book: wait until it closes
    const warning = s.warning - dt
    return { remaining: 0, warning, reload: warning <= 0 }
  }
  const remaining = s.remaining - dt
  if (remaining <= 0 && !t.reading) return { remaining: 0, warning: cfg.warningMs, reload: false }
  return { remaining, warning: null, reload: false }
}
