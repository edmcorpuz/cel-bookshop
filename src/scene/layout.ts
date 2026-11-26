import { SHELF } from '../config'
import type { Book } from '../data/books'
import { rng } from '../data/rng'

export interface Slot {
  book: Book
  level: number
  /** bottom-centre of the book, spine side */
  x: number
  y: number
  z: number
  /** lean around z, radians */
  tilt: number
}
export interface Bookend {
  x: number
  y: number
  facing: 1 | -1
}
export interface Layout {
  slots: Slot[]
  bookends: Bookend[]
  decor: { x: number; y: number }
}

export const levelY = (level: number) =>
  0.12 + level * ((SHELF.height - 0.12) / SHELF.levels) + SHELF.board / 2

// eye-level shelf first so the featured books land where you look
const FILL_ORDER = [3, 2, 4, 1, 0]

export function computeLayout(books: Book[]): Layout {
  const r = rng(7)
  const slots: Slot[] = []
  const bookends: Bookend[] = []
  const inner = SHELF.width - SHELF.side * 2
  const bayW = (inner - (SHELF.bays - 1) * SHELF.side) / SHELF.bays
  let next = 0
  let decor = { x: 0, y: 0 }

  for (const level of FILL_ORDER) {
    const y = levelY(level)
    for (let bay = 0; bay < SHELF.bays; bay++) {
      const start = -inner / 2 + bay * (bayW + SHELF.side)
      let cursor = start + 0.015
      const end = start + bayW - 0.015
      if (level === 2 && bay === 1) {
        decor = { x: cursor + 0.1, y }
        cursor += 0.22
      } else if (r() < 0.35) {
        bookends.push({ x: cursor + 0.01, y, facing: 1 })
        cursor += 0.03
      }
      const leanAtEnd = r() < 0.4
      while (next < books.length) {
        const book = books[next]
        if (r() < 0.08) cursor += 0.02 + r() * 0.06 // a gap where someone took a book
        const lean = leanAtEnd && end - cursor < 0.22
        const tilt = lean ? 0.22 + r() * 0.12 : (r() - 0.5) * 0.02
        const reach = lean ? book.height * Math.sin(tilt) + book.thickness : book.thickness
        if (cursor + reach > end) break
        slots.push({
          book,
          level,
          x: lean ? cursor + book.height * Math.sin(tilt) + (book.thickness / 2) * Math.cos(tilt) : cursor + book.thickness / 2,
          y: y + (lean ? (book.thickness / 2) * Math.sin(tilt) : 0),
          z: -r() * 0.015,
          tilt,
        })
        next++
        cursor += reach + 0.002
        if (lean) break
      }
    }
  }
  return { slots, bookends, decor }
}

/** Keyboard neighbour: dx = ±1 along a shelf, dy = ±1 between shelves. */
export function neighbour(slots: Slot[], id: string | null, dx: number, dy: number): Slot | undefined {
  const cur = slots.find((s) => s.book.id === id)
  if (!cur) return slots.reduce((a, b) => (Math.abs(b.x) + Math.abs(b.level - 3) < Math.abs(a.x) + Math.abs(a.level - 3) ? b : a))
  if (dx) {
    const row = slots.filter((s) => s.level === cur.level).sort((a, b) => a.x - b.x)
    return row[row.indexOf(cur) + dx]
  }
  const row = slots.filter((s) => s.level === cur.level + dy)
  return row.sort((a, b) => Math.abs(a.x - cur.x) - Math.abs(b.x - cur.x))[0]
}
