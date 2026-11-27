import { useEffect, useRef } from 'react'
import { activeBook, useStore, type ReaderTheme } from '../state/store'

const THEMES: ReaderTheme[] = ['light', 'sepia', 'dark']

/** Plain 2D reader: no 3D, pagination, font size, themes, progress. */
export function FullscreenReader() {
  const book = useStore(activeBook)
  const { page, fontSize, theme, turn, closeBook, setReader } = useStore()
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => heading.current?.focus(), [])

  // browser Esc leaves Fullscreen API first; treat that as "back to the shelf"
  useEffect(() => {
    const onChange = () => !document.fullscreenElement && useStore.getState().mode === 'fullscreen' && useStore.getState().closeBook()
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  if (!book) return null
  const total = book.pages.length
  return (
    <div className={`reader reader-${theme}`} role="dialog" aria-modal="true" aria-labelledby="reader-title">
      <header className="reader-bar">
        <button className="btn" onClick={closeBook} aria-label="Back to the shelf (Escape)">
          ← Shelf
        </button>
        <div className="reader-tools" role="group" aria-label="Reading settings">
          <button className="btn" onClick={() => setReader({ fontSize: Math.max(14, fontSize - 2) })} aria-label="Smaller text">
            A−
          </button>
          <button className="btn" onClick={() => setReader({ fontSize: Math.min(34, fontSize + 2) })} aria-label="Larger text">
            A+
          </button>
          {THEMES.map((t) => (
            <button key={t} className="btn" aria-pressed={theme === t} onClick={() => setReader({ theme: t })}>
              {t[0].toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
      </header>

      <article className="reader-page" style={{ fontSize }}>
        <h1 id="reader-title" ref={heading} tabIndex={-1} className="reader-title">
          {book.title}
        </h1>
        <p className="reader-author">{book.author}</p>
        {page === 0 ? <p className="reader-hint">Use the arrow keys or the buttons below to turn the page.</p> : (
          <div aria-live="polite">
            {book.pages[page].split('\n').map((seg, i) =>
              seg.startsWith('# ') ? <h2 key={i}>{seg.slice(2)}</h2> : seg.startsWith('## ') ? <h3 key={i}>{seg.slice(3)}</h3> : <p key={i}>{seg}</p>,
            )}
          </div>
        )}
      </article>

      <footer className="reader-bar">
        <button className="btn" onClick={() => turn(-1)} disabled={page === 0}>
          ◀ Previous
        </button>
        <div className="reader-progress">
          <span>
            Page {page + 1} of {total}
          </span>
          <progress max={total - 1} value={page} aria-label="Reading progress" />
        </div>
        <button className="btn btn-gold" onClick={() => turn(1)} disabled={page >= total - 1}>
          Next ▶
        </button>
      </footer>
    </div>
  )
}
