import { useState } from 'react'
import { useAutoRefresh } from '../hooks/useAutoRefresh'
import { activeBook, useStore } from '../state/store'

function ReadingControls() {
  const book = useStore(activeBook)
  const { page, mode, turn, closeBook, openFullscreen } = useStore()
  if (!book) return null
  const ready = mode === 'reading'
  return (
    <nav className="reading-bar" aria-label="Reading controls">
      <button className="btn" onClick={() => turn(-1)} disabled={!ready || page === 0}>
        ◀ Prev
      </button>
      <span className="reading-count" aria-live="polite">
        {page + 1}–{Math.min(page + 2, book.pages.length)} / {book.pages.length}
      </span>
      <button className="btn" onClick={() => turn(1)} disabled={!ready || page + 2 >= book.pages.length}>
        Next ▶
      </button>
      <button className="btn btn-accent" onClick={() => openFullscreen()}>
        Read in Full Screen
      </button>
      <button className="btn" onClick={closeBook} disabled={mode === 'closing'}>
        Back to shelf (Esc)
      </button>
    </nav>
  )
}

export function HUD() {
  const { skipAnimations, setSkip, mode, speedLines } = useStore()
  const [help, setHelp] = useState(false)
  const { secondsLeft, snooze } = useAutoRefresh()
  const reading3d = mode === 'opening' || mode === 'reading' || mode === 'closing'

  return (
    <>
      <div className={`speed-lines ${speedLines ? 'on' : ''}`} aria-hidden />
      <header className="hud-top">
        <h1 className="logo">
          <span>Dan's</span> Book Nook
        </h1>
        <div className="hud-controls">
          <label className="toggle">
            <input type="checkbox" checked={skipAnimations} onChange={(e) => setSkip(e.target.checked)} />
            <span>Skip animations</span>
          </label>
          <button className="btn" aria-expanded={help} aria-controls="help" onClick={() => setHelp(!help)}>
            ? Help
          </button>
        </div>
      </header>
      {help && (
        <aside id="help" className="help" aria-label="Controls">
          <h2>Controls</h2>
          <ul>
            <li>
              <b>Mouse</b> look around · <b>scroll</b> or <b>drag</b> to slide along the shelf · <b>click</b> a spine to take it
            </li>
            <li>
              <b>Touch</b> drag to pan · tap a spine
            </li>
            <li>
              <b>Tab / arrows</b> move between books · <b>Enter</b> takes one
            </li>
            <li>
              Reading: <b>← →</b>, swipe, or click a page to turn · <b>Esc</b> back to shelf
            </li>
            <li>Hover the LEGO houses on top.</li>
          </ul>
        </aside>
      )}
      {reading3d && <ReadingControls />}
      {secondsLeft !== null && (
        <div className="toast" role="status">
          <span>Refreshing in {secondsLeft}s…</span>
          <button className="btn" onClick={snooze}>
            Not now
          </button>
        </div>
      )}
    </>
  )
}
