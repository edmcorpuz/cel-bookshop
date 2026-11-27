import { useMemo, useState } from 'react'
import type { Book } from '../data/books'
import { useStore } from '../state/store'

interface Hit {
  book: Book
  page: number
  before: string
  match: string
  after: string
}

function find(books: Book[], query: string): Hit[] {
  const q = query.trim().toLowerCase()
  if (q.length < 2) return []
  const hits: Hit[] = []
  for (const book of books) {
    if (book.title.toLowerCase().includes(q) || book.author.toLowerCase().includes(q)) {
      hits.push({ book, page: 0, before: '', match: '', after: book.author })
      continue
    }
    const page = book.pages.findIndex((p) => p.toLowerCase().includes(q))
    if (page < 1) continue
    const text = book.pages[page].replace(/^#{1,2} /gm, '').replace(/\n/g, ' ')
    const i = text.toLowerCase().indexOf(q)
    const start = Math.max(0, i - 40)
    hits.push({
      book,
      page,
      before: (start > 0 ? '…' : '') + text.slice(start, i),
      match: text.slice(i, i + q.length),
      after: text.slice(i + q.length, i + q.length + 50) + '…',
    })
  }
  return hits.slice(0, 8)
}

/** Search titles, authors and page text. Picking a hit slides to the book and bookmarks the page. */
export function Search() {
  const books = useStore((s) => s.books)
  const [query, setQuery] = useState('')
  const hits = useMemo(() => find(books, query), [books, query])

  const go = (hit: Hit) => {
    const s = useStore.getState()
    s.bookmark(hit.book.id, hit.page)
    s.setPanel(null)
    // the hidden shelf button moves the camera and shows the book card; no 3D → open the reader
    const spine = document.querySelector<HTMLButtonElement>(`[data-id="${hit.book.id}"]`)
    if (spine) spine.focus()
    else s.openFullscreen(hit.book.id)
  }

  return (
    <section id="panel-search" className="panel" aria-label="Search books">
      <label className="panel-label" htmlFor="search-input">
        Search the nook
      </label>
      <input
        id="search-input"
        className="search-input"
        type="search"
        autoFocus
        placeholder="Title, author or a line from a page"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && hits[0] && go(hits[0])}
        aria-describedby="search-status"
      />
      <p id="search-status" className="panel-note" aria-live="polite">
        {query.trim().length < 2 ? 'Type at least 2 letters.' : hits.length ? `${hits.length} found` : 'Nothing on the shelf matches that.'}
      </p>
      {hits.length > 0 && (
        <ul className="search-results">
          {hits.map((h) => (
            <li key={h.book.id}>
              <button className="search-hit" onClick={() => go(h)}>
                <span className="search-swatch" style={{ background: h.book.spineColor }} aria-hidden />
                <span>
                  <strong>{h.book.title}</strong>
                  <small>
                    {h.page > 0 ? `p. ${h.page}: ` : ''}
                    {h.before}
                    {h.match && <mark>{h.match}</mark>}
                    {h.after}
                  </small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
