import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { SHELF } from '../config'
import { ModelSlot } from './ModelSlot'
import { Ink } from './Outline'
import { toon } from './ToonMaterial'

// LEGO proportions, scaled up 2.5x so they read from the aisle
const P = 0.02 // stud pitch
const PLATE = P * 0.4 // plate height; a brick is 3 plates
const GAP = 0.0007 // seam between bricks

const C = {
  green: '#4f9a3a',
  grey: '#9a9a92',
  tan: '#d8c08c',
  cream: '#f1e6c8',
  red: '#c8323a',
  teal: '#1f8a84',
  navy: '#24356b',
  mustard: '#e0a526',
  brown: '#6b4322',
  white: '#f4f1ea',
  black: '#262220',
  glass: '#8fc3dc',
  lit: '#ffd56b',
  yellow: '#f2c218',
}

interface Brick {
  x: number // studs
  y: number // plates
  z: number // studs
  w: number
  d: number
  h: number // plates
  c: string
  lit?: boolean
}
type Cell = 'glass' | 'lit' | 'door' | null

/** Tiny brick-by-brick builder. Walls use a running bond so seams never line up. */
class Build {
  bricks: Brick[] = []
  add(x: number, y: number, z: number, w: number, d: number, h: number, c: string, lit = false) {
    this.bricks.push({ x, y, z, w, d, h, c, lit })
    return this
  }
  plate(x: number, z: number, w: number, d: number, y: number, c: string, seg = 4) {
    for (let i = 0; i < w; i += seg) this.add(x + i, y, z, Math.min(seg, w - i), d, 1, c)
    return this
  }
  walls(x0: number, z0: number, w: number, d: number, y0: number, layers: number, c: string, cell: (x: number, z: number, layer: number) => Cell = () => null) {
    for (let L = 0; L < layers; L++) {
      const y = y0 + L * 3
      const runs: [number, number][][] = [
        Array.from({ length: w }, (_, i) => [x0 + i, z0]),
        Array.from({ length: w }, (_, i) => [x0 + i, z0 + d - 1]),
        Array.from({ length: d - 2 }, (_, i) => [x0, z0 + 1 + i]),
        Array.from({ length: d - 2 }, (_, i) => [x0 + w - 1, z0 + 1 + i]),
      ]
      runs.forEach((run, r) => {
        const alongX = r < 2
        let i = 0
        let first = true
        while (i < run.length) {
          const [x, z] = run[i]
          const k = cell(x, z, L)
          if (k) {
            const color = k === 'door' ? C.brown : k === 'lit' ? C.lit : C.glass
            this.add(x, y, z, 1, 1, 3, color, k === 'lit')
            i++
            continue
          }
          let len = first && (L + r) % 2 ? 1 : 2
          first = false
          while (len > 1 && (i + len > run.length || cell(run[i + 1][0], run[i + 1][1], L))) len--
          this.add(x, y, z, alongX ? len : 1, alongX ? 1 : len, 3, c)
          i += len
        }
      })
    }
    return this
  }
  /** stepped gable roof running along x */
  roof(x0: number, z0: number, w: number, d: number, y0: number, c: string) {
    for (let k = 0; k * 2 < d; k++) this.plate(x0, z0 + k, w, d - 2 * k, y0 + k * 3, c).plate(x0, z0 + k, w, d - 2 * k, y0 + k * 3 + 1, c).plate(x0, z0 + k, w, d - 2 * k, y0 + k * 3 + 2, c)
    return this
  }
}

const cottage = () => {
  const win = (x: number, z: number, L: number): Cell =>
    z === 1 && (x === 5 || x === 6) && L < 3 ? 'door' : (L === 1 || L === 2) && ((z === 1 && (x === 2 || x === 9)) || (x === 1 && z === 4)) ? (x === 2 ? 'lit' : 'glass') : null
  return new Build().plate(0, 0, 12, 9, 0, C.green).walls(1, 1, 10, 7, 1, 4, C.cream, win).roof(0, 0, 12, 9, 13, C.red).add(8, 22, 3, 2, 2, 9, C.brown)
}
const townhouse = () => {
  const win = (x: number, z: number, L: number): Cell =>
    z === 1 && (x === 3 || x === 4) && L < 3 ? 'door' : z === 1 && (x === 2 || x === 5) && L % 4 > 0 && L % 4 < 3 ? (L > 4 ? 'lit' : 'glass') : null
  return new Build().plate(0, 0, 8, 8, 0, C.grey).walls(1, 1, 6, 6, 1, 9, C.teal, win).plate(0, 0, 8, 8, 28, C.navy).walls(0, 0, 8, 8, 29, 1, C.navy)
}
const shop = () => {
  const win = (x: number, z: number, L: number): Cell =>
    z === 1 && x === 8 && L < 3 ? 'door' : z === 1 && x >= 2 && x <= 6 && L >= 1 && L <= 2 ? 'glass' : z === 1 && x === 4 && L === 4 ? 'lit' : null
  const b = new Build().plate(0, 0, 11, 9, 0, C.grey).walls(1, 1, 9, 7, 1, 6, C.mustard, win)
  for (let x = 0; x < 11; x++) b.add(x, 13, -1, 1, 2, 1, x % 2 ? C.white : C.red) // striped awning
  return b.plate(1, 1, 9, 7, 19, C.brown).add(3, 20, 1, 5, 1, 3, C.navy) // roof + sign
}
const lighthouse = () => {
  const b = new Build().plate(0, 0, 8, 8, 0, C.tan).walls(2, 2, 4, 4, 1, 10, C.red)
  b.bricks.forEach((k) => k.c === C.red && Math.floor((k.y - 1) / 6) % 2 && (k.c = C.white)) // bands
  b.add(2, 31, 2, 1, 4, 6, C.lit, true).add(5, 31, 2, 1, 4, 6, C.lit, true).add(3, 31, 2, 2, 1, 6, C.lit, true).add(3, 31, 5, 2, 1, 6, C.lit, true)
  return b.plate(1, 1, 6, 6, 37, C.black).add(2, 38, 2, 4, 4, 3, C.red).add(3, 41, 3, 2, 2, 3, C.red)
}
const tree = () => new Build().plate(0, 0, 4, 4, 0, C.green).add(1, 1, 1, 2, 2, 9, C.brown).add(0, 10, 0, 4, 4, 6, C.green).add(1, 16, 1, 2, 2, 6, '#3e7a3a')

/** Studs go on every top cell not covered by another brick. */
function studsOf(bricks: Brick[]) {
  const filled = new Set<string>()
  for (const b of bricks) for (let x = 0; x < b.w; x++) for (let z = 0; z < b.d; z++) for (let y = 0; y < b.h; y++) filled.add(`${b.x + x},${b.y + y},${b.z + z}`)
  const out: { x: number; y: number; z: number; c: string }[] = []
  for (const b of bricks) for (let x = 0; x < b.w; x++) for (let z = 0; z < b.d; z++) if (!filled.has(`${b.x + x},${b.y + b.h},${b.z + z}`)) out.push({ x: b.x + x, y: b.y + b.h, z: b.z + z, c: b.c })
  return out
}

const box = new THREE.BoxGeometry(1, 1, 1)
const stud = new THREE.CylinderGeometry(P * 0.3, P * 0.3, P * 0.22, 10)
const white = toon('#ffffff')
const litMat = new THREE.MeshBasicMaterial({ color: C.lit })

function Instanced({ items, geometry, material, place }: { items: { c: string }[]; geometry: THREE.BufferGeometry; material: THREE.Material; place: (i: number, m: THREE.Object3D) => void }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const o = new THREE.Object3D()
    const col = new THREE.Color()
    items.forEach((it, i) => {
      place(i, o)
      o.updateMatrix()
      mesh.setMatrixAt(i, o.matrix)
      mesh.setColorAt(i, col.set(it.c))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [items, place])
  if (!items.length) return null
  return (
    <instancedMesh ref={ref} args={[geometry, material, items.length]}>
      <Ink />
    </instancedMesh>
  )
}

/** One model: instanced bricks + instanced studs + flickering lit windows. ~3 draw calls (+ outlines). */
function LegoModel({ make }: { make: () => Build }) {
  const { solid, lit, studs, size } = useMemo(() => {
    const all = make().bricks
    const size = all.reduce((m, b) => Math.max(m, b.x + b.w), 0)
    const depth = all.reduce((m, b) => Math.max(m, b.z + b.d), 0)
    return { solid: all.filter((b) => !b.lit), lit: all.filter((b) => b.lit), studs: studsOf(all), size: [size, depth] }
  }, [make])
  const ox = (-size[0] * P) / 2
  const oz = (-size[1] * P) / 2
  const placeBrick = (list: Brick[]) => (i: number, o: THREE.Object3D) => {
    const b = list[i]
    o.position.set(ox + (b.x + b.w / 2) * P, (b.y + b.h / 2) * PLATE, oz + (b.z + b.d / 2) * P)
    o.scale.set(b.w * P - GAP, b.h * PLATE - GAP, b.d * P - GAP)
  }
  const placeSolid = useMemo(() => placeBrick(solid), [solid])
  const placeLit = useMemo(() => placeBrick(lit), [lit])
  const placeStud = useMemo(
    () => (i: number, o: THREE.Object3D) => {
      const s = studs[i]
      o.position.set(ox + (s.x + 0.5) * P, s.y * PLATE + P * 0.11, oz + (s.z + 0.5) * P)
      o.scale.set(1, 1, 1)
    },
    [studs],
  )
  return (
    <group>
      <Instanced items={solid} geometry={box} material={white} place={placeSolid} />
      <Instanced items={lit} geometry={box} material={litMat} place={placeLit} />
      <Instanced items={studs} geometry={stud} material={white} place={placeStud} />
    </group>
  )
}

function Minifig() {
  const y = toon(C.yellow)
  return (
    <group scale={1.25}>
      <mesh position={[-0.0045, 0.008, 0]} material={toon(C.navy)}>
        <boxGeometry args={[0.0085, 0.016, 0.009]} />
        <Ink px={2} />
      </mesh>
      <mesh position={[0.0045, 0.008, 0]} material={toon(C.navy)}>
        <boxGeometry args={[0.0085, 0.016, 0.009]} />
        <Ink px={2} />
      </mesh>
      <mesh position={[0, 0.0225, 0]} material={toon(C.red)}>
        <boxGeometry args={[0.018, 0.013, 0.01]} />
        <Ink px={2} />
      </mesh>
      <mesh position={[0, 0.036, 0]} material={y}>
        <cylinderGeometry args={[0.0055, 0.0055, 0.011, 12]} />
        <Ink px={2} />
      </mesh>
      <mesh position={[0, 0.044, 0]} material={toon(C.black)}>
        <cylinderGeometry args={[0.0065, 0.0065, 0.004, 12]} />
        <Ink px={2} />
      </mesh>
    </group>
  )
}

/** Bounce + wobble on hover: a decaying spring kicked by pointer-over. */
function Wobbly({ x, children }: { x: number; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  const kick = useRef(-10)
  useFrame(({ clock }) => {
    const g = ref.current
    if (!g) return
    const t = clock.elapsedTime - kick.current
    const k = t < 1.4 ? Math.exp(-t * 3.5) : 0
    g.position.y = Math.abs(Math.sin(t * 14)) * 0.025 * k
    g.rotation.z = Math.sin(t * 18) * 0.08 * k
  })
  const clock = useThree((s) => s.clock)
  const poke = (e: { stopPropagation(): void }) => {
    e.stopPropagation()
    if (clock.elapsedTime - kick.current > 0.6) kick.current = clock.elapsedTime
  }
  return (
    <group position={[x, 0, 0]}>
      <group ref={ref} onPointerOver={poke} onClick={poke}>
        {children}
      </group>
    </group>
  )
}

const HOUSES: { name: string; x: number; make: () => Build }[] = [
  { name: 'lego-cottage', x: -1.15, make: cottage },
  { name: 'lego-townhouse', x: -0.62, make: townhouse },
  { name: 'lego-tree', x: -0.25, make: tree },
  { name: 'lego-shop', x: 0.3, make: shop },
  { name: 'lego-lighthouse', x: 1.05, make: lighthouse },
]

export function LegoHouses() {
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    // candle-ish flicker on every lit window
    const f = 0.85 + Math.sin(t * 9) * 0.06 + Math.sin(t * 23.7) * 0.05 + (Math.sin(t * 2.3) > 0.97 ? -0.35 : 0)
    litMat.color.setScalar(f) // instance colour carries the hue
  })
  return (
    <group position={[0, SHELF.height + 0.04, -SHELF.depth / 2 + 0.02]}>
      {HOUSES.map((h) => (
        <Wobbly key={h.name} x={h.x}>
          <ModelSlot name={h.name} fallback={<LegoModel make={h.make} />} />
        </Wobbly>
      ))}
      <Wobbly x={0.62}>
        <group position={[0, 0, 0.08]}>
          <Minifig />
        </group>
      </Wobbly>
    </group>
  )
}
