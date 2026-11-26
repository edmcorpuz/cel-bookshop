import { useStore } from '../state/store'
import { PALETTE, SHELF } from '../config'
import { BookRig, ShelfBook } from './Book'
import { levelY } from './layout'
import { ModelSlot } from './ModelSlot'
import { Ink } from './Outline'
import { toon } from './ToonMaterial'

type V3 = [number, number, number]

function Board({ pos, size, color = PALETTE.wood }: { pos: V3; size: V3; color?: string }) {
  return (
    <mesh position={pos} material={toon(color)}>
      <boxGeometry args={size} />
      <Ink />
    </mesh>
  )
}

function ShelfFrame() {
  const { width: w, height: h, depth: d, board, side, levels, bays } = SHELF
  const inner = w - side * 2
  const bayW = (inner - (bays - 1) * side) / bays
  return (
    <group>
      <Board pos={[0, h / 2, -d + 0.01]} size={[w, h, 0.02]} color={PALETTE.woodDark} />
      <Board pos={[-w / 2 + side / 2, h / 2, -d / 2]} size={[side, h, d]} />
      <Board pos={[w / 2 - side / 2, h / 2, -d / 2]} size={[side, h, d]} />
      {Array.from({ length: bays - 1 }, (_, i) => (
        <Board key={i} pos={[-inner / 2 + (i + 1) * bayW + i * side + side / 2, h / 2, -d / 2]} size={[side * 0.8, h, d - 0.02]} />
      ))}
      {Array.from({ length: levels }, (_, i) => (
        <Board key={i} pos={[0, levelY(i) - board / 2, -d / 2 + 0.005]} size={[inner, board, d - 0.01]} color={PALETTE.woodLight} />
      ))}
      {/* top + crown + kick plate */}
      <Board pos={[0, h + 0.02, -d / 2 + 0.01]} size={[w + 0.1, 0.04, d + 0.06]} />
      <Board pos={[0, h - 0.025, 0.012]} size={[w, 0.05, 0.025]} color={PALETTE.woodDark} />
      <Board pos={[0, 0.06, 0.005]} size={[w, 0.12, 0.02]} color={PALETTE.woodDark} />
    </group>
  )
}

function Bookend({ x, y }: { x: number; y: number }) {
  const m = toon(PALETTE.spines[3])
  return (
    <group position={[x, y, -0.09]}>
      <mesh position={[0.04, 0.003, 0]} material={m}>
        <boxGeometry args={[0.1, 0.006, 0.12]} />
        <Ink />
      </mesh>
      <mesh position={[0, 0.08, 0]} material={m}>
        <boxGeometry args={[0.008, 0.16, 0.12]} />
        <Ink />
      </mesh>
    </group>
  )
}

function Plant() {
  return (
    <group>
      <mesh position={[0, 0.05, 0]} material={toon('#c0643a')}>
        <cylinderGeometry args={[0.055, 0.042, 0.1, 12]} />
        <Ink />
      </mesh>
      {[
        [0, 0.15, 0, 0.07],
        [-0.05, 0.13, 0.02, 0.05],
        [0.05, 0.14, -0.01, 0.055],
        [0.01, 0.21, 0.01, 0.045],
      ].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} material={toon(i % 2 ? '#3e7a3a' : '#5c9a3e')}>
          <icosahedronGeometry args={[r, 1]} />
          <Ink />
        </mesh>
      ))}
    </group>
  )
}

export function Bookshelf() {
  const { slots, bookends, decor } = useStore((s) => s.layout)
  const activeId = useStore((s) => s.activeId)
  const mode = useStore((s) => s.mode)
  const active = slots.find((s) => s.book.id === activeId)
  return (
    <group>
      <ModelSlot name="bookshelf" fallback={<ShelfFrame />} />
      {slots.map((s) => (
        <ShelfBook key={s.book.id} slot={s} />
      ))}
      {bookends.map((b, i) => (
        <Bookend key={i} x={b.x} y={b.y} />
      ))}
      <group position={[decor.x, decor.y, -0.14]}>
        <ModelSlot name="decor-plant" fallback={<Plant />} />
      </group>
      {active && mode !== 'shelf' && mode !== 'fullscreen' && <BookRig key={active.book.id} slot={active} />}
    </group>
  )
}
