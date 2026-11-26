import { useAutoRefresh } from '../hooks/useAutoRefresh'
import { activeBook, useStore, type Panel } from '../state/store'
import { Contact } from './Contact'
import { Search } from './Search'

function ReadingControls() {
  const book = useStore(activeBook)
  const { page, mode, turn, closeBook, openFullscreen } = useStore()
  if (!book) return null
  const ready = mode === 'reading'
  return (
    <nav className="reading-bar" aria-label="Reading controls">
      <button className="btn" onClick={() => turn(-1)} disabled={!ready || page === 0} aria-label="Previous pages">
        ←
      </button>
      <span className="reading-count" aria-live="polite">
        {page + 1}–{Math.min(page + 2, book.pages.length)} of {book.pages.length}
      </span>
      <button className="btn" onClick={() => turn(1)} disabled={!ready || page + 2 >= book.pages.length} aria-label="Next pages">
        →
      </button>
      <button className="btn btn-gold" onClick={() => openFullscreen()}>
        Read in Full Screen
      </button>
      <button className="btn" onClick={closeBook} disabled={mode === 'closing'}>
        Back to shelf
      </button>
    </nav>
  )
}

function Help() {
  return (
    <section id="panel-help" className="panel" aria-labelledby="help-title">
      <h2 id="help-title" className="panel-title">
        How to browse
      </h2>
      <ul className="help-list">
        <li>
          <b>Mouse:</b> look around, scroll or drag to slide, click a spine to take the book
        </li>
        <li>
          <b>Touch:</b> drag to pan, tap a spine
        </li>
        <li>
          <b>Keyboard:</b> Tab or arrow keys between books, Enter to take one, / to search
        </li>
        <li>
          <b>Reading:</b> ← → keys, swipe, or click a page. Esc goes back to the shelf.
        </li>
        <li>Hover the LEGO buildings on top. Click the poster to reach Dan.</li>
      </ul>
    </section>
  )
}

const PANELS: Record<Exclude<Panel, null>, () => React.JSX.Element> = { search: Search, contact: Contact, help: Help }

export function HUD() {
  const { skipAnimations, setSkip, mode, speedLines, panel, setPanel } = useStore()
  const { secondsLeft, snooze } = useAutoRefresh()
  const reading3d = mode === 'opening' || mode === 'reading' || mode === 'closing'
  const toggle = (p: Exclude<Panel, null>) => setPanel(panel === p ? null : p)
  const Open = panel && PANELS[panel]

  return (
    <>
      <div className={`speed-lines ${speedLines ? 'on' : ''}`} aria-hidden />
      <header className="hud-top">
        <a className="brand" href={import.meta.env.BASE_URL} aria-label="Dan's Book Nook, by D.B. Management Group">
          <span className="brand-mark" aria-hidden>
            D.B.
          </span>
          <span className="brand-text">
            <span className="brand-name">Dan's Book Nook</span>
            <span className="brand-sub">by D.B. Management Group</span>
          </span>
        </a>
        <div className="hud-controls">
          <button className="btn" aria-expanded={panel === 'search'} aria-controls="panel-search" onClick={() => toggle('search')}>
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-4-4" />
            </svg>
            Search
          </button>
          <button className="btn btn-gold" aria-expanded={panel === 'contact'} aria-controls="panel-contact" onClick={() => toggle('contact')}>
            Contact Dan
          </button>
          <label className="toggle">
            <input type="checkbox" aria-label="Skip animations" checked={skipAnimations} onChange={(e) => setSkip(e.target.checked)} />
            <span className="long">Skip animations</span>
            <span className="short" aria-hidden>
              Skip
            </span>
          </label>
          <button className="btn btn-icon" aria-label="Help" aria-expanded={panel === 'help'} aria-controls="panel-help" onClick={() => toggle('help')}>
            ?
          </button>
        </div>
      </header>
      {Open && <Open />}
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
