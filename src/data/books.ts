import { mockBooks, type Book } from './books.mock'

export type { Book }

/**
 * The only place the app gets books from. Swap the body for
 * `fetch('/api/books').then(r => r.json())` when a backend exists.
 */
export async function fetchBooks(): Promise<Book[]> {
  return mockBooks()
}
