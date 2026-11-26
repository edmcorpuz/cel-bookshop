import { SHELF } from '../config'
import { useStore } from '../state/store'

/** No-WebGL fallback: an illustrated 2D shelf whose spines open the full-screen reader. */
export function Fallback2D() {
  const slots = useStore((s) => s.layout.slots)
  const open = useStore((s) => s.openFullscreen)
  const levels = Array.from({ length: SHELF.levels }, (_, i) => SHELF.levels - 1 - i)
  return (
    <main className="flat-shelf" aria-label="Bookshelf (2D)">
      <div className="flat-houses" aria-hidden>
        {['Cottage', 'Townhouse', 'Tree', 'Shop', 'Lighthouse'].map((h) => (
          <span key={h} className="flat-house">
            {h}
          </span>
        ))}
      </div>
      {levels.map((level) => (
        <ul key={level} className="flat-row">
          {slots
            .filter((s) => s.level === level)
            .sort((a, b) => a.x - b.x)
            .map(({ book }) => (
              <li key={book.id}>
                <button
                  className="flat-spine"
                  style={{ background: book.spineColor, height: `${book.height * 360}px`, width: `${book.thickness * 600}px` }}
                  onClick={() => open(book.id)}
                  aria-label={`${book.title} by ${book.author}`}
                  title={book.title}
                />
              </li>
            ))}
        </ul>
      ))}
    </main>
  )
}
