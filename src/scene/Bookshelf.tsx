import { useMemo } from 'react'
import * as THREE from 'three'
import { PALETTE, SHELF, SHELF_TOP } from '../config'
import { useStore } from '../state/store'
import { BookRig, ShelfBook } from './Book'
import type { Decor } from './layout'
import { ModelSlot } from './ModelSlot'
import { mat, type Finish } from './Materials'
import { Ink } from './Outline'

type V3 = [number, number, number]

function Box({ pos, size, color = PALETTE.wood, rot, finish = 'wood' }: { pos: V3; size: V3; color?: string; rot?: V3; finish?: Finish }) {
  return (
    <mesh position={pos} rotation={rot} material={mat(color, finish)}>
      <boxGeometry args={size} />
      <Ink />
    </mesh>
  )
}

/** The nook: three open shelves on a two-door cabinet. */
function NookFrame() {
  const { width: w, base, depth: d, board, side, levels, levelGap } = SHELF
  const top = SHELF_TOP
  const h = top - base
  return (
    <group>
      {/* cabinet */}
      <Box pos={[0, base / 2, -d / 2 - 0.02]} size={[w + 0.04, base, d + 0.06]} color={PALETTE.woodDark} />
      <Box pos={[-w / 4 - 0.005, base / 2 + 0.03, 0.015]} size={[w / 2 - 0.03, base - 0.14, 0.02]} color={PALETTE.wood} />
      <Box pos={[w / 4 + 0.005, base / 2 + 0.03, 0.015]} size={[w / 2 - 0.03, base - 0.14, 0.02]} color={PALETTE.wood} />
      <Box pos={[-0.04, base / 2 + 0.05, 0.03]} size={[0.012, 0.07, 0.012]} color={PALETTE.gold} finish="metal" />
      <Box pos={[0.04, base / 2 + 0.05, 0.03]} size={[0.012, 0.07, 0.012]} color={PALETTE.gold} finish="metal" />
      <Box pos={[0, base - 0.01, -d / 2 - 0.01]} size={[w + 0.1, 0.03, d + 0.1]} color={PALETTE.woodLight} />
      {/* shelf unit */}
      <Box pos={[0, base + h / 2, -d + 0.01]} size={[w, h, 0.02]} color={PALETTE.woodDark} />
      <Box pos={[-w / 2 + side / 2, base + h / 2, -d / 2]} size={[side, h, d]} />
      <Box pos={[w / 2 - side / 2, base + h / 2, -d / 2]} size={[side, h, d]} />
      {Array.from({ length: levels }, (_, i) => (
        <Box key={i} pos={[0, base + i * levelGap + board / 2, -d / 2 + 0.005]} size={[w - side * 2, board, d - 0.01]} color={PALETTE.woodLight} />
      ))}
      <Box pos={[0, top - 0.015, -d / 2 + 0.01]} size={[w + 0.08, 0.03, d + 0.06]} />
      <Box pos={[0, top - 0.04, 0.012]} size={[w, 0.022, 0.02]} color={PALETTE.woodDark} />
    </group>
  )
}

function Plant() {
  return (
    <group>
      <mesh position={[0, 0.05, 0]} material={mat('#c0643a', 'matte')}>
        <cylinderGeometry args={[0.055, 0.042, 0.1, 40]} />
        <Ink />
      </mesh>
      {[
        [0, 0.15, 0, 0.07],
        [-0.05, 0.13, 0.02, 0.05],
        [0.05, 0.14, -0.01, 0.055],
        [0.01, 0.21, 0.01, 0.045],
      ].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} material={mat(i % 2 ? '#2f5d3a' : '#4f8a3e', 'matte')}>
          <icosahedronGeometry args={[r, 6]} />
          <Ink />
        </mesh>
      ))}
    </group>
  )
}

/** Two books lying flat with a gold trophy brick on top. Decor only. */
function Stack() {
  return (
    <group>
      <Box pos={[0, 0.02, 0]} size={[0.22, 0.04, 0.17]} color={PALETTE.spines[0]} finish="cloth" />
      <Box pos={[0.01, 0.055, 0]} size={[0.19, 0.03, 0.15]} color={PALETTE.spines[2]} rot={[0, 0.08, 0]} finish="cloth" />
      <Box pos={[0.02, 0.09, 0]} size={[0.05, 0.04, 0.05]} color={PALETTE.gold} finish="metal" />
    </group>
  )
}

/** A framed little circuit board, for the PCB man. */
function PcbPlaque() {
  const map = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 192
    const x = c.getContext('2d')!
    x.fillStyle = '#1e6b3a'
    x.fillRect(0, 0, 256, 192)
    x.strokeStyle = PALETTE.gold
    x.lineWidth = 5
    x.lineCap = 'round'
    for (let i = 0; i < 9; i++) {
      const y = 20 + i * 19
      x.beginPath()
      x.moveTo(12, y)
      x.lineTo(80 + ((i * 37) % 60), y)
      x.lineTo(110 + ((i * 37) % 60), y + (i % 2 ? 18 : -18))
      x.lineTo(244, y + (i % 2 ? 18 : -18))
      x.stroke()
    }
    x.fillStyle = '#111'
    x.fillRect(96, 66, 64, 60)
    x.fillStyle = PALETTE.gold
    for (let i = 0; i < 7; i++) {
      x.fillRect(100 + i * 8, 58, 4, 8)
      x.fillRect(100 + i * 8, 126, 4, 8)
    }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  return (
    <group rotation={[-0.18, 0, 0]} position={[0, 0, -0.06]}>
      <Box pos={[0, 0.08, 0]} size={[0.17, 0.14, 0.012]} color={PALETTE.navyMid} finish="matte" />
      <mesh position={[0, 0.08, 0.0065]} material={mat('#ffffff', 'plastic', map)}>
        <planeGeometry args={[0.145, 0.115]} />
      </mesh>
    </group>
  )
}

function Bookend() {
  const m = mat(PALETTE.gold, 'metal')
  return (
    <group position={[0, 0, -0.09]}>
      <mesh position={[0.035, 0.003, 0]} material={m}>
        <boxGeometry args={[0.08, 0.006, 0.11]} />
        <Ink />
      </mesh>
      <mesh position={[0, 0.075, 0]} material={m}>
        <boxGeometry args={[0.008, 0.15, 0.11]} />
        <Ink />
      </mesh>
    </group>
  )
}

const DECOR = { plant: Plant, stack: Stack, pcb: PcbPlaque, bookend: Bookend }

function DecorPiece({ d }: { d: Decor }) {
  const C = DECOR[d.kind]
  return (
    <group position={[d.x, d.y, d.kind === 'bookend' ? 0 : -0.13]}>
      {d.kind === 'plant' ? <ModelSlot name="decor-plant" fallback={<Plant />} /> : <C />}
    </group>
  )
}

export function Bookshelf() {
  const { slots, decor } = useStore((s) => s.layout)
  const activeId = useStore((s) => s.activeId)
  const mode = useStore((s) => s.mode)
  const active = slots.find((s) => s.book.id === activeId)
  return (
    <group>
      <ModelSlot name="bookshelf" fallback={<NookFrame />} />
      {slots.map((s) => (
        <ShelfBook key={s.book.id} slot={s} />
      ))}
      {decor.map((d, i) => (
        <DecorPiece key={i} d={d} />
      ))}
      {active && mode !== 'shelf' && mode !== 'fullscreen' && <BookRig key={active.book.id} slot={active} />}
    </group>
  )
}
