import { PALETTE } from '../config'
import { paginate } from '../scene/textures'
import { mockBooks, type Book } from './books.mock'

export type { Book }

/** Dan's real books, imported from his manuscripts with tools/import-books.py. */
interface Manuscript {
  title: string
  subtitle: string
  author: string
  blocks: string[]
}
const manuscripts = import.meta.glob<Manuscript>('./books/*.json', { import: 'default' })

const SHELF_SIZE = 18
const DAN_SPINES = [PALETTE.spines[0], PALETTE.spines[2], PALETTE.spines[3], PALETTE.spines[1]]

/**
 * The only place the app gets books from: Dan's books first (they land on the
 * eye-level shelf), then the placeholder library to fill the nook.
 * Swap the body for `fetch('/api/books')` when a backend exists.
 */
export async function fetchBooks(): Promise<Book[]> {
  // page layout measures text, so the heading font must be loaded first
  await document.fonts.load('700 46px "Space Grotesk"').catch(() => null)
  const entries = Object.entries(manuscripts)
  const dan = await Promise.all(
    entries.map(async ([path, load], i): Promise<Book> => {
      const m = await load()
      const pages = ['', ...paginate(m.blocks)]
      return {
        id: 'dan-' + path.split('/').pop()!.replace('.json', ''),
        title: m.title,
        subtitle: m.subtitle,
        author: m.author,
        spineColor: DAN_SPINES[i % DAN_SPINES.length],
        height: 0.28,
        thickness: Math.min(0.075, 0.03 + pages.length * 0.00012), // thicker book, more pages
        depth: 0.2,
        pages,
      }
    }),
  )
  return [...dan, ...mockBooks(SHELF_SIZE - dan.length)]
}
