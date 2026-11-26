import { create } from 'zustand'
import type { Book } from '../data/books'
import { computeLayout, type Layout } from '../scene/layout'

/**
 * shelf      – browsing
 * opening    – 3D get-the-book timeline playing forward
 * reading    – 3D open spread
 * closing    – timeline playing in reverse
 * fullscreen – 2D reader, no 3D animation
 */
export type Mode = 'shelf' | 'opening' | 'reading' | 'closing' | 'fullscreen'
export type ReaderTheme = 'light' | 'sepia' | 'dark'
export type Panel = 'contact' | 'search' | 'help' | null

export const RESTORE_KEY = 'bookshop:restore'
const SKIP_KEY = 'bookshop:skipAnimations'
const READER_KEY = 'bookshop:reader'

interface Restore {
  focusedId: string | null
  bookmarks: Record<string, number>
  railX: number
  railY: number
  lastReader: '3d' | 'fullscreen'
}

function readJSON<T>(storage: Storage, key: string): T | null {
  try {
    return JSON.parse(storage.getItem(key) ?? 'null') as T | null
  } catch {
    return null
  }
}

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const storedSkip = readJSON<boolean>(localStorage, SKIP_KEY)
const reader = readJSON<{ fontSize: number; theme: ReaderTheme }>(localStorage, READER_KEY)
const restore = readJSON<Restore>(sessionStorage, RESTORE_KEY)
sessionStorage.removeItem(RESTORE_KEY)

interface State {
  books: Book[]
  layout: Layout
  focusedId: string | null
  activeId: string | null
  mode: Mode
  /** content page index; in 3D it is the left page of the spread (always even) */
  page: number
  bookmarks: Record<string, number>
  railX: number
  railY: number
  skipAnimations: boolean
  fontSize: number
  theme: ReaderTheme
  speedLines: boolean
  lastReader: '3d' | 'fullscreen'
  restored: boolean
  panel: Panel

  setPanel(p: Panel): void
  bookmark(id: string, page: number): void
  setBooks(books: Book[]): void
  focus(id: string | null): void
  setRail(x: number, y: number): void
  select(id: string): void
  openFullscreen(id?: string): void
  finishOpening(): void
  closeBook(): void
  finishClosing(): void
  turn(dir: 1 | -1): void
  setSkip(v: boolean): void
  setReader(p: Partial<{ fontSize: number; theme: ReaderTheme }>): void
  snapshot(): Restore
}

export const useStore = create<State>()((set, get) => ({
  books: [],
  layout: { slots: [], decor: [] },
  focusedId: restore?.focusedId ?? null,
  activeId: null,
  mode: 'shelf',
  page: 0,
  bookmarks: restore?.bookmarks ?? {},
  railX: restore?.railX ?? 0,
  railY: restore?.railY ?? 0,
  skipAnimations: storedSkip ?? reducedMotion,
  fontSize: reader?.fontSize ?? 20,
  theme: reader?.theme ?? 'sepia',
  speedLines: false,
  lastReader: restore?.lastReader ?? '3d',
  restored: !!restore,
  panel: null,

  setPanel: (panel) => set({ panel }),
  bookmark: (id, page) => set({ bookmarks: { ...get().bookmarks, [id]: page } }),

  setBooks: (books) => set({ books, layout: computeLayout(books) }),
  focus: (focusedId) => set({ focusedId }),
  setRail: (railX, railY) => set({ railX, railY }),

  select(id) {
    if (get().mode !== 'shelf') return
    if (get().skipAnimations) return get().openFullscreen(id)
    const mark = get().bookmarks[id] ?? 0
    set({ activeId: id, focusedId: id, mode: 'opening', page: mark - (mark % 2), lastReader: '3d' })
  },

  openFullscreen(id) {
    const bookId = id ?? get().activeId
    if (!bookId) return
    const page = id ? (get().bookmarks[id] ?? 0) : get().page
    set({ activeId: bookId, focusedId: bookId, mode: 'fullscreen', page, lastReader: 'fullscreen' })
    // called from a click, so the user-activation requirement is met
    document.documentElement.requestFullscreen?.().catch(() => {})
  },

  finishOpening: () => get().mode === 'opening' && set({ mode: 'reading' }),

  closeBook() {
    const { mode, activeId, page, bookmarks } = get()
    if (!activeId) return
    const saved = { bookmarks: { ...bookmarks, [activeId]: page } }
    if (mode === 'fullscreen') {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
      set({ ...saved, mode: 'shelf', activeId: null })
    } else if (mode === 'opening' || mode === 'reading') {
      set({ ...saved, mode: 'closing' })
    }
  },

  finishClosing: () => set({ mode: 'shelf', activeId: null, speedLines: false }),

  turn(dir) {
    const { mode, page, activeId, books } = get()
    const book = books.find((b) => b.id === activeId)
    if (!book) return
    const step = mode === 'fullscreen' ? 1 : 2
    const last = mode === 'fullscreen' ? book.pages.length - 1 : book.pages.length - 1 - ((book.pages.length - 1) % 2)
    if (mode !== 'fullscreen' && mode !== 'reading') return
    set({ page: Math.max(0, Math.min(last, page + dir * step)) })
  },

  setSkip(skipAnimations) {
    localStorage.setItem(SKIP_KEY, JSON.stringify(skipAnimations))
    set({ skipAnimations })
  },

  setReader(p) {
    set(p)
    const { fontSize, theme } = get()
    localStorage.setItem(READER_KEY, JSON.stringify({ fontSize, theme }))
  },

  snapshot() {
    const { focusedId, bookmarks, railX, railY, lastReader, activeId, page } = get()
    return { focusedId, bookmarks: activeId ? { ...bookmarks, [activeId]: page } : bookmarks, railX, railY, lastReader }
  },
}))

export const activeBook = (s: State) => s.books.find((b) => b.id === s.activeId)
