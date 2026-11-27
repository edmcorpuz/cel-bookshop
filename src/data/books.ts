import { PALETTE } from '../config'
import { paginate } from '../scene/textures'

export interface Book {
  id: string
  title: string
  subtitle?: string
  author: string
  spineColor: string
  /** metres */
  height: number
  thickness: number
  depth: number
  /** page text; page 0 is the title page. Segments split by newlines: "# " chapter, "## " section, else paragraph */
  pages: string[]
}

/** Dan's real books, imported from his manuscripts with tools/import-books.py. */
interface Manuscript {
  title: string
  subtitle: string
  author: string
  blocks: string[]
}
const manuscripts = import.meta.glob<Manuscript>('./books/*.json', { import: 'default' })

const DAN_SPINES = [PALETTE.spines[0], PALETTE.spines[2], PALETTE.spines[3], PALETTE.spines[1], PALETTE.spines[5], PALETTE.spines[6]]

/**
 * The only place the app gets books from: Dan's own books, nothing else.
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
  return dan
}
