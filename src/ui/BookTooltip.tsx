import { useStore } from '../state/store'

/** Persona-style card for the hovered / focused book. */
export function BookTooltip() {
  const book = useStore((s) => (s.mode === 'shelf' ? s.books.find((b) => b.id === s.focusedId) : undefined))
  if (!book) return null
  const { select, openFullscreen } = useStore.getState()
  return (
    <section className="tooltip" aria-live="polite" aria-label="Selected book">
      <div className="tooltip-slab" style={{ background: book.spineColor }} aria-hidden />
      <p className="tooltip-kicker">Now browsing</p>
      <h2 className="tooltip-title">{book.title}</h2>
      <p className="tooltip-author">{book.author}</p>
      <div className="tooltip-actions">
        <button className="btn btn-accent" onClick={() => select(book.id)}>
          Get the book
        </button>
        <button className="btn" onClick={() => openFullscreen(book.id)}>
          Read in Full Screen
        </button>
      </div>
    </section>
  )
}
