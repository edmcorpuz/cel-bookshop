import { useEffect, useRef } from 'react'
import { CAMERA, SHELF } from '../config'
import { railLimits } from '../scene/camera'
import { neighbour } from '../scene/layout'
import { useStore } from '../state/store'

/**
 * Visually hidden buttons mirroring the 3D spines: gives Tab order, Enter,
 * and screen-reader access. Focus is shown in 3D (the spine glows gold, the book slides out, and the card appears).
 */
export function ShelfNav() {
  const slots = useStore((s) => s.layout.slots)
  const mode = useStore((s) => s.mode)
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useStore.getState()
      if (e.key === 'Escape') return s.panel ? s.setPanel(null) : s.closeBook()
      if (e.key === '/' && !(e.target as HTMLElement).closest?.('input, textarea')) {
        e.preventDefault()
        return s.setPanel('search')
      }
      if (s.mode === 'reading' || s.mode === 'fullscreen') {
        if (e.key === 'ArrowRight') s.turn(1)
        if (e.key === 'ArrowLeft') s.turn(-1)
        return
      }
      if (s.mode !== 'shelf' || (e.target as HTMLElement).closest?.('.hud-top, .tooltip, .panel')) return
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]
      if (!d) return
      e.preventDefault()
      const next = neighbour(slots, s.focusedId, d[0], d[1])
      if (next) list.current?.querySelector<HTMLButtonElement>(`[data-id="${next.book.id}"]`)?.focus()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [slots])

  // Tab order follows the shelves top to bottom, left to right
  const ordered = [...slots].sort((a, b) => b.level - a.level || a.x - b.x)
  return (
    <nav className="sr-only" aria-label="Bookshelf" ref={list} inert={mode !== 'shelf'}>
      {ordered.map((s) => (
        <button
          key={s.book.id}
          data-id={s.book.id}
          aria-label={`${s.book.title} by ${s.book.author}, shelf ${SHELF.levels - s.level}`}
          onFocus={() => {
            const st = useStore.getState()
            st.focus(s.book.id)
            const l = railLimits(innerWidth / innerHeight)
            const y = s.y + s.book.height / 2 - CAMERA.eyeHeight
            st.setRail(Math.max(-l.x, Math.min(l.x, s.x)), Math.max(l.yMin, Math.min(l.yMax, y)))
          }}
          onClick={() => useStore.getState().select(s.book.id)}
        />
      ))}
    </nav>
  )
}
