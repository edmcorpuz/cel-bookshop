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
export type DecorKind = 'plant' | 'stack' | 'pcb' | 'bookend'
export interface Decor {
  kind: DecorKind
  x: number
  y: number
}
export interface Layout {
  slots: Slot[]
  decor: Decor[]
}

/** top surface of shelf board `level` (0 = bottom) */
export const levelY = (level: number) => SHELF.base + level * SHELF.levelGap + SHELF.board

// what sits beside the books on each shelf, and how much room it takes
const SHELF_DECOR: { kind: DecorKind; side: 'left' | 'right'; width: number }[] = [
  { kind: 'plant', side: 'right', width: 0.2 },
  { kind: 'stack', side: 'left', width: 0.24 },
  { kind: 'pcb', side: 'right', width: 0.2 },
]

/** Packs the books evenly over the shelves, with one decor piece and a bookend per shelf. */
export function computeLayout(books: Book[]): Layout {
  const r = rng(7)
  const slots: Slot[] = []
  const decor: Decor[] = []
  const inner = SHELF.width - SHELF.side * 2
  const perLevel = Math.ceil(books.length / SHELF.levels)
  let next = 0

  // top shelf first so the featured books sit closest to eye height
  for (let level = SHELF.levels - 1; level >= 0; level--) {
    const y = levelY(level)
    const d = SHELF_DECOR[level % SHELF_DECOR.length]
    let cursor = -inner / 2 + 0.02
    let end = inner / 2 - 0.02
    if (d.side === 'left') {
      decor.push({ kind: d.kind, x: cursor + d.width / 2, y })
      cursor += d.width
    } else {
      decor.push({ kind: d.kind, x: end - d.width / 2, y })
      end -= d.width
    }
    decor.push({ kind: 'bookend', x: cursor + 0.005, y })
    cursor += 0.02

    const row = books.slice(next, next + perLevel)
    row.forEach((book, i) => {
      const lean = row.length > 1 && i === row.length - 1 && end - cursor > book.thickness + 0.1 // a lone book stands upright
      const tilt = lean ? 0.2 + r() * 0.1 : (r() - 0.5) * 0.02
      if (lean) {
        slots.push({
          book,
          level,
          x: cursor + book.height * Math.sin(tilt) + (book.thickness / 2) * Math.cos(tilt),
          y: y + (book.thickness / 2) * Math.sin(tilt),
          z: -r() * 0.01,
          tilt,
        })
      } else {
        slots.push({ book, level, x: cursor + book.thickness / 2, y, z: -r() * 0.012, tilt })
        cursor += book.thickness + 0.003
      }
    })
    next += row.length
  }
  return { slots, decor }
}

/** Keyboard neighbour: dx = ±1 along a shelf, dy = ±1 between shelves. */
export function neighbour(slots: Slot[], id: string | null, dx: number, dy: number): Slot | undefined {
  const cur = slots.find((s) => s.book.id === id)
  if (!cur) return slots[0]
  if (dx) {
    const row = slots.filter((s) => s.level === cur.level).sort((a, b) => a.x - b.x)
    return row[row.indexOf(cur) + dx]
  }
  const row = slots.filter((s) => s.level === cur.level + dy)
  return row.sort((a, b) => Math.abs(a.x - cur.x) - Math.abs(b.x - cur.x))[0]
}
