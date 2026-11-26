import { lazy, Suspense, useEffect } from 'react'
import { fetchBooks } from './data/books'
import { useStore } from './state/store'
import { BookTooltip } from './ui/BookTooltip'
import { Fallback2D } from './ui/Fallback2D'
import { FullscreenReader } from './ui/FullscreenReader'
import { HUD } from './ui/HUD'
import { Loader } from './ui/Loader'
import { ShelfNav } from './ui/ShelfNav'

// three.js is the heavy part: load it after the shell, and wait for the spine font
const Bookshop = lazy(() =>
  Promise.all([import('./scene/Bookshop'), document.fonts.load('700 48px "Space Grotesk"').catch(() => null)]).then(([m]) => m),
)

const hasWebGL = (() => {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
})()

export default function App() {
  const ready = useStore((s) => s.books.length > 0)
  const mode = useStore((s) => s.mode)

  useEffect(() => {
    fetchBooks().then(useStore.getState().setBooks)
  }, [])

  if (!ready) return <Loader />
  return (
    <>
      {hasWebGL ? (
        <main className="stage" aria-label="Bookshop">
          <Suspense fallback={<Loader />}>
            <Bookshop />
          </Suspense>
          <ShelfNav />
          <BookTooltip />
        </main>
      ) : (
        <Fallback2D />
      )}
      <HUD />
      {mode === 'fullscreen' && <FullscreenReader />}
      <div className="grain" aria-hidden />
    </>
  )
}
