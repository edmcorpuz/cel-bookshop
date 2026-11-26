import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { PALETTE, SHELF, SHELF_TOP } from '../config'
import { ModelSlot } from './ModelSlot'
import { Ink } from './Outline'
import { toon } from './ToonMaterial'

// LEGO proportions, scaled up ~2.4x so the detail reads from the aisle
const P = 0.019 // stud pitch
const PLATE = P * 0.4 // plate height; a brick is 3 plates
const GAP = 0.0006 // seam between parts

const C = {
  base: '#5f6a5a',
  walk: '#a8a49a',
  stone: '#9a8f7e',
  brown: '#7b3f2c',
  red: '#a23a2e',
  trim: '#ece3cf',
  cornice: '#3d2b25',
  roof: '#4b4b52',
  iron: '#1f1d1c',
  door: '#24493a',
  glass: '#8fbfd8',
  lit: '#ffcf6b',
  wood: '#8a5a2b',
  woodDark: '#5a3a1e',
  green: '#3f8a3a',
  leaf: '#2f6e34',
  leafLight: '#58a443',
  white: '#f4f1ea',
  navy: '#1f3a6e',
  gold: PALETTE.gold,
  cream: '#efe3c6',
  flower: '#d6455a',
  yellow: '#f2c218',
}

type Kind = 'brick' | 'tile' | 'slope' | 'cyl' | 'lit'
type Dir = 'front' | 'back' | 'left' | 'right'
/** x/z in studs (z = 0 is the front, facing the camera), y in plates */
interface Part {
  k: Kind
  x: number
  y: number
  z: number
  w: number
  d: number
  h: number
  c: string
  dir?: Dir
}
type Cell = 'glass' | 'lit' | 'door' | null
interface Fig {
  x: number
  z: number
  torso: string
  legs: string
  hat?: string
}
interface Model {
  parts: Part[]
  figs?: Fig[]
  sign?: { x: number; y: number; z: number; w: number; h: number; text: string }
}

/** Brick-by-brick builder. Walls use a running bond so seams never line up. */
class Build {
  parts: Part[] = []
  figs: Fig[] = []
  add(k: Kind, x: number, y: number, z: number, w: number, d: number, h: number, c: string, dir?: Dir) {
    this.parts.push({ k, x, y, z, w, d, h, c, dir })
    return this
  }
  brick = (x: number, y: number, z: number, w: number, d: number, h: number, c: string) => this.add('brick', x, y, z, w, d, h, c)
  tile = (x: number, y: number, z: number, w: number, d: number, h: number, c: string) => this.add('tile', x, y, z, w, d, h, c)
  cyl = (x: number, y: number, z: number, dia: number, h: number, c: string) => this.add('cyl', x, y, z, dia, dia, h, c)
  slope = (x: number, y: number, z: number, w: number, d: number, h: number, c: string, dir: Dir) => this.add('slope', x, y, z, w, d, h, c, dir)

  walls(x0: number, z0: number, w: number, d: number, y0: number, layers: number, c: string, cell: (x: number, z: number, layer: number) => Cell = () => null, L0 = 0) {
    for (let L = L0; L < L0 + layers; L++) {
      const y = y0 + (L - L0) * 3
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
            if (k === 'lit') this.add('lit', x, y, z, 1, 1, 3, C.lit)
            else this.tile(x, y, z, 1, 1, 3, k === 'door' ? C.door : C.glass)
            i++
            continue
          }
          let len = first && (L + r) % 2 ? 1 : 2
          first = false
          while (len > 1 && (i + len > run.length || cell(run[i + 1][0], run[i + 1][1], L))) len--
          this.brick(x, y, z, alongX ? len : 1, alongX ? 1 : len, 3, c)
          i += len
        }
      })
    }
    return this
  }
  /** sill + lintel around a front window `width` studs wide, `h` plates tall */
  trim(x: number, y: number, z: number, width: number, h: number, c = C.trim) {
    this.tile(x - 0.2, y - 1, z - 0.35, width + 0.4, 0.45, 1, c)
    return this.tile(x - 0.15, y + h, z - 0.25, width + 0.3, 0.35, 1, c)
  }
  /** iron railing along x at front depth z */
  railX(x0: number, x1: number, y: number, z: number, h = 4) {
    for (let x = x0; x <= x1 + 1e-6; x += 0.9) this.tile(x, y, z, 0.16, 0.16, h, C.iron)
    return this.tile(x0, y + h, z - 0.02, x1 - x0 + 0.16, 0.2, 0.5, C.iron)
  }
  fig(x: number, z: number, torso: string, legs = C.navy, hat?: string) {
    this.figs.push({ x, z, torso, legs, hat })
    return this
  }
  done(extra?: Partial<Model>): Model {
    return { parts: this.parts, figs: this.figs, ...extra }
  }
}

/** Park Slope-style brownstone: stoop with railings, sills and lintels, cornice on brackets. */
const brownstone = () => {
  const b = new Build().brick(0, 0, 0, 10, 12, 1, C.base).tile(0, 1, 0, 10, 4, 1, C.walk).brick(1, 1, 4, 8, 7, 1, C.stone)
  const lit = new Set(['2,1', '4,4', '6,7', '2,10'])
  const win = (x: number, z: number, L: number): Cell => {
    if (z !== 4) return null
    const floor = Math.floor(L / 3)
    const inFloor = L % 3
    if (floor === 0) return (x === 2 || x === 3) && inFloor === 1 ? (lit.has(`${x},${L}`) ? 'lit' : 'glass') : null
    if (floor === 1 && x === 6) return inFloor < 2 ? 'door' : 'lit' // parlour door + transom
    const cols = floor === 1 ? [2, 4] : [2, 4, 6]
    return cols.includes(x) && inFloor > 0 ? (lit.has(`${x},${L}`) ? 'lit' : 'glass') : null
  }
  b.walls(1, 4, 8, 7, 2, 12, C.brown, win)
  for (let f = 1; f < 4; f++) for (const x of f === 1 ? [2, 4] : [2, 4, 6]) b.trim(x, 2 + f * 9 + 3, 4, 1, 6)
  b.trim(2, 5, 4, 2, 3)
  b.tile(1, 11, 3.6, 3.8, 0.4, 1, C.trim) // belt course
  // stoop up to the parlour floor
  ;[3, 5, 7, 9].forEach((h, i) => b.brick(5, 2, i, 3, 1, h, C.stone))
  for (let i = 0; i < 4; i++) {
    const top = 2 + [3, 5, 7, 9][i]
    b.tile(5, top, i + 0.4, 0.16, 0.16, 4, C.iron).tile(7.84, top, i + 0.4, 0.16, 0.16, 4, C.iron)
    b.tile(5, top + 4, i, 0.16, 1, 0.5, C.iron).tile(7.84, top + 4, i, 0.16, 1, 0.5, C.iron)
  }
  b.railX(1, 4.6, 2, 3.4) // areaway fence
  // flower box under the parlour window
  b.tile(1.8, 14, 3.3, 1.4, 0.6, 1, C.woodDark).cyl(2.1, 15, 3.45, 0.4, 1, C.flower).cyl(2.6, 15, 3.4, 0.4, 1, C.leafLight)
  // cornice: brackets, frieze, crown
  for (const x of [1.2, 3.1, 5, 6.9, 8.4]) b.tile(x, 35, 3.55, 0.4, 0.5, 2, C.cornice)
  b.tile(0.8, 37, 3.4, 8.4, 0.75, 1, C.cornice).tile(0.6, 38, 3.2, 8.8, 0.95, 1, C.cornice)
  // roof
  b.tile(1, 38, 4, 8, 7, 1, C.roof).brick(2, 39, 8, 2, 2, 6, C.red).tile(2, 45, 8, 2, 2, 1, C.cornice).brick(6, 39, 7, 2, 2, 3, C.roof)
  // street lamp
  b.cyl(0.2, 2, 0.5, 0.3, 30, C.iron).add('lit', -0.05, 32, 0.25, 0.8, 0.8, 2, C.lit).tile(-0.15, 34, 0.15, 1, 1, 0.6, C.iron)
  return b.fig(3, 1.3, C.red, C.navy, C.cornice).done()
}

/** Walk-up with a corner deli, a zig-zag fire escape and a rooftop water tower. */
const walkup = () => {
  const b = new Build().brick(0, 0, 0, 10, 10, 1, C.base).tile(0, 1, 0, 10, 2, 1, C.walk).brick(1, 1, 2, 8, 7, 1, C.stone)
  const lit = new Set(['3,4', '5,7', '6,10'])
  const win = (x: number, z: number, L: number): Cell => {
    if (z !== 2) return null
    if (L < 3) return x === 6 ? (L < 2 ? 'door' : 'glass') : x >= 2 && x <= 5 && L > 0 ? 'lit' : null
    return [2, 3, 5, 6].includes(x) && L % 3 > 0 ? (lit.has(`${x},${L}`) ? 'lit' : 'glass') : null
  }
  b.walls(1, 2, 8, 7, 2, 12, C.red, win)
  for (let f = 1; f < 4; f++) for (const x of [2, 5]) b.trim(x, 2 + f * 9 + 3, 2, 2, 6, C.trim)
  // deli awning: green and white stripes
  for (let x = 1; x < 9; x++) b.slope(x, 9, 0.6, 1, 1.4, 2, x % 2 ? C.green : C.white, 'front')
  // fire escape: platforms, rails and ladders on floors 2-4
  for (let f = 1; f < 4; f++) {
    const y = 2 + f * 9
    b.tile(1.6, y, 0.9, 5, 1.1, 0.5, C.iron)
    b.railX(1.6, 6.4, y + 0.5, 0.9, 3)
    b.tile(1.6, y + 0.5, 0.9, 0.16, 1.1, 3.5, C.iron).tile(6.44, y + 0.5, 0.9, 0.16, 1.1, 3.5, C.iron)
    if (f < 3) {
      b.tile(5.2, y + 0.5, 1.3, 0.12, 0.12, 9, C.iron).tile(5.9, y + 0.5, 1.3, 0.12, 0.12, 9, C.iron)
      for (let r = 2; r < 9; r += 2) b.tile(5.2, y + r, 1.3, 0.82, 0.12, 0.3, C.iron)
    }
  }
  // cornice
  for (const x of [1.2, 3.2, 5.2, 7.4]) b.tile(x, 36, 1.55, 0.4, 0.5, 2, C.cornice)
  b.tile(0.7, 38, 1.4, 8.6, 0.7, 1, C.cornice).tile(1, 38, 2, 8, 7, 1, C.roof)
  // water tower on stilts
  for (const [x, z] of [[3.2, 4.2], [5.5, 4.2], [3.2, 6.5], [5.5, 6.5]]) b.tile(x, 39, z, 0.3, 0.3, 7, C.woodDark)
  b.tile(3, 46, 4, 3.4, 3.4, 1, C.woodDark).cyl(3.1, 47, 4.1, 3.2, 10, C.wood)
  b.cyl(3.05, 49.5, 4.05, 3.3, 0.5, C.iron).cyl(3.05, 54, 4.05, 3.3, 0.5, C.iron)
  b.cyl(3.4, 57, 4.4, 2.6, 1, C.woodDark).cyl(3.9, 58, 4.9, 1.6, 1.4, C.woodDark).cyl(4.45, 59.4, 5.45, 0.5, 1, C.iron)
  b.brick(1, 39, 6, 2, 2, 6, C.roof).tile(1, 45, 6, 2, 2, 1, C.cornice) // stair bulkhead
  return b.fig(7.5, 0.7, C.white, C.iron).done()
}

/** Corner bookshop in DBMG navy and gold, with a sign, awning, mansard roof and a book cart. */
const bookshop = () => {
  const b = new Build().brick(0, 0, 0, 12, 11, 1, C.base).tile(0, 1, 0, 12, 3, 1, C.walk).brick(1, 1, 3, 10, 8, 1, C.navy)
  const win = (x: number, z: number, L: number): Cell => {
    if (z !== 3) return null
    if (L < 4) {
      if (x === 6 || x === 7) return L < 2 ? 'door' : L === 2 ? 'lit' : null
      return L === 1 || L === 2 ? ((x >= 2 && x <= 4) || (x >= 9 && x <= 10) ? 'lit' : null) : null
    }
    return [2, 3, 6, 7, 9, 10].includes(x) && (L === 5 || L === 6) ? (x === 6 || x === 9 ? 'lit' : 'glass') : null
  }
  b.walls(1, 3, 10, 8, 2, 4, C.navy, win)
  b.walls(1, 3, 10, 8, 14, 3, C.cream, win, 4)
  // gold pilasters + sign band
  for (const x of [0.8, 5.35, 10.5]) b.tile(x, 2, 2.75, 0.7, 0.3, 12, C.gold)
  b.tile(1, 11, 2.7, 10, 0.3, 3, C.gold)
  // striped awning over the windows (below the sign)
  for (let x = 1; x < 11; x++) if (x !== 6 && x !== 7) b.slope(x, 9, 1.3, 1, 1.4, 2, x % 2 ? C.navy : C.gold, 'front')
  // upper windows: trim + flower boxes
  for (const x of [2, 6, 9]) {
    b.trim(x, 17, 3, 2, 6, C.navy)
    b.tile(x - 0.1, 15, 2.4, 2.2, 0.6, 1, C.woodDark).cyl(x + 0.2, 16, 2.5, 0.45, 1, C.flower).cyl(x + 1.2, 16, 2.5, 0.45, 1, C.leafLight)
  }
  b.tile(0.7, 23, 2.6, 10.6, 0.6, 1, C.navy) // cornice band
  // mansard roof all round, flat top, a lit dormer
  b.slope(1, 24, 3, 10, 1, 3, C.navy, 'front').slope(1, 24, 10, 10, 1, 3, C.navy, 'back')
  b.slope(1, 24, 4, 1, 6, 3, C.navy, 'left').slope(10, 24, 4, 1, 6, 3, C.navy, 'right')
  b.tile(2, 26, 4, 8, 6, 1, C.roof)
  b.brick(5, 24, 3, 2, 1, 5, C.cream).add('lit', 5.4, 25, 2.9, 1.2, 0.2, 3, C.lit).slope(5, 29, 3, 2, 1, 2, C.navy, 'front')
  b.brick(8, 27, 7, 2, 2, 6, C.red).tile(8, 33, 7, 2, 2, 1, C.cornice) // chimney
  // sidewalk: book cart + bench
  b.tile(8.5, 2, 0.4, 2.6, 1.2, 3, C.woodDark)
  ;[C.gold, C.navy, C.flower, C.green, C.cream].forEach((c, i) => b.tile(8.7 + i * 0.45, 5, 0.6, 0.38, 0.8, 2.5, c))
  b.tile(1, 4, 0.5, 3, 1, 0.6, C.wood).tile(1.2, 2, 0.6, 0.3, 0.8, 2, C.iron).tile(3.5, 2, 0.6, 0.3, 0.8, 2, C.iron)
  return b.fig(6.5, 1.2, C.navy, C.iron, C.gold).done({ sign: { x: 1.3, y: 11.5, z: 2.68, w: 9.4, h: 2, text: "DAN'S BOOKS" } })
}

const tree = () =>
  new Build()
    .brick(0, 0, 0, 4, 4, 1, C.base)
    .cyl(1.5, 1, 1.5, 1, 12, C.woodDark)
    .cyl(0, 11, 0, 4, 5, C.leaf)
    .cyl(0.4, 16, 0.4, 3.2, 4, C.leafLight)
    .cyl(1, 20, 1, 2, 3, C.leaf)
    .done()

// ---------- rendering ----------

const box = new THREE.BoxGeometry(1, 1, 1)
const wedge = (() => {
  // unit wedge: tall at the back (-z), low at the front (+z)
  const A = [-0.5, -0.5, -0.5], B = [0.5, -0.5, -0.5], Cc = [0.5, -0.5, 0.5], D = [-0.5, -0.5, 0.5], E = [-0.5, 0.5, -0.5], F = [0.5, 0.5, -0.5]
  const tris = [A, B, Cc, A, Cc, D, A, E, F, A, F, B, E, D, Cc, E, Cc, F, A, D, E, B, F, Cc]
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3))
  g.computeVertexNormals()
  return g
})()
const cylinder = new THREE.CylinderGeometry(0.5, 0.5, 1, 18)
const stud = new THREE.CylinderGeometry(0.3, 0.3, 0.22, 12)
const white = toon('#ffffff')
const litMat = new THREE.MeshBasicMaterial({ color: '#ffffff' })
const DIR_ANGLE: Record<Dir, number> = { front: 0, right: Math.PI / 2, back: Math.PI, left: -Math.PI / 2 }

/** Studs go on every exposed top cell of a whole-stud brick. */
function studsOf(parts: Part[]) {
  const filled = new Set<string>()
  for (const b of parts)
    for (let x = Math.floor(b.x); x < Math.ceil(b.x + b.w); x++)
      for (let z = Math.floor(b.z); z < Math.ceil(b.z + b.d); z++) for (let y = Math.floor(b.y); y < Math.ceil(b.y + b.h); y++) filled.add(`${x},${y},${z}`)
  const out: { x: number; y: number; z: number; c: string }[] = []
  for (const b of parts) {
    if (b.k !== 'brick' || !Number.isInteger(b.x + b.z + b.w + b.d + b.y + b.h)) continue
    for (let x = 0; x < b.w; x++) for (let z = 0; z < b.d; z++) if (!filled.has(`${b.x + x},${b.y + b.h},${b.z + z}`)) out.push({ x: b.x + x + 0.5, y: b.y + b.h, z: b.z + z + 0.5, c: b.c })
  }
  return out
}

function Instanced({ count, geometry, material, fill }: { count: number; geometry: THREE.BufferGeometry; material: THREE.Material; fill: (m: THREE.InstancedMesh) => void }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    fill(mesh)
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [fill])
  if (!count) return null
  return (
    <instancedMesh ref={ref} args={[geometry, material, count]}>
      <Ink />
    </instancedMesh>
  )
}

function signTexture(text: string) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 110
  const x = c.getContext('2d')!
  x.fillStyle = PALETTE.gold
  x.fillRect(0, 0, 512, 110)
  x.fillStyle = PALETTE.navy
  x.font = '700 70px "Space Grotesk", sans-serif'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.fillText(text, 256, 60)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function Minifig({ fig }: { fig: Fig }) {
  return (
    <group scale={1.4}>
      {[-0.0045, 0.0045].map((x) => (
        <mesh key={x} position={[x, 0.008, 0]} material={toon(fig.legs)}>
          <boxGeometry args={[0.0085, 0.016, 0.009]} />
          <Ink px={1.5} />
        </mesh>
      ))}
      <mesh position={[0, 0.0225, 0]} material={toon(fig.torso)}>
        <boxGeometry args={[0.018, 0.013, 0.01]} />
        <Ink px={1.5} />
      </mesh>
      <mesh position={[0, 0.036, 0]} material={toon(C.yellow)}>
        <cylinderGeometry args={[0.0055, 0.0055, 0.011, 16]} />
        <Ink px={1.5} />
      </mesh>
      {fig.hat && (
        <mesh position={[0, 0.044, 0]} material={toon(fig.hat)}>
          <cylinderGeometry args={[0.0062, 0.0062, 0.005, 16]} />
          <Ink px={1.5} />
        </mesh>
      )}
    </group>
  )
}

/** One model: instanced bricks/tiles, slopes, rounds, studs and lit windows (~5 draw calls + outlines). */
function LegoModel({ make }: { make: () => Model }) {
  const model = useMemo(make, [make])
  const { groups, studs, cx, cz } = useMemo(() => {
    const ps = model.parts
    const minX = Math.min(...ps.map((p) => p.x)), maxX = Math.max(...ps.map((p) => p.x + p.w))
    const minZ = Math.min(...ps.map((p) => p.z)), maxZ = Math.max(...ps.map((p) => p.z + p.d))
    return {
      groups: {
        box: ps.filter((p) => p.k === 'brick' || p.k === 'tile'),
        slope: ps.filter((p) => p.k === 'slope'),
        cyl: ps.filter((p) => p.k === 'cyl'),
        lit: ps.filter((p) => p.k === 'lit'),
      },
      studs: studsOf(ps),
      cx: (minX + maxX) / 2,
      cz: (minZ + maxZ) / 2,
    }
  }, [model])
  // studs → metres; z flips so stud z = 0 faces the camera
  const at = (x: number, y: number, z: number) => new THREE.Vector3((x - cx) * P, y * PLATE, (cz - z) * P)

  const fills = useMemo(() => {
    const o = new THREE.Object3D()
    const col = new THREE.Color()
    const place = (list: Part[]) => (mesh: THREE.InstancedMesh) =>
      list.forEach((p, i) => {
        o.position.copy(at(p.x + p.w / 2, p.y + p.h / 2, p.z + p.d / 2))
        const side = p.dir === 'left' || p.dir === 'right'
        o.rotation.set(0, p.dir ? DIR_ANGLE[p.dir] : 0, 0)
        o.scale.set((side ? p.d : p.w) * P - GAP, p.h * PLATE - GAP, (side ? p.w : p.d) * P - GAP)
        o.updateMatrix()
        mesh.setMatrixAt(i, o.matrix)
        mesh.setColorAt(i, col.set(p.c))
      })
    return {
      box: place(groups.box),
      slope: place(groups.slope),
      cyl: place(groups.cyl),
      lit: place(groups.lit),
      stud: (mesh: THREE.InstancedMesh) =>
        studs.forEach((s, i) => {
          o.position.copy(at(s.x, s.y, s.z)).y += P * 0.11
          o.rotation.set(0, 0, 0)
          o.scale.setScalar(P)
          o.updateMatrix()
          mesh.setMatrixAt(i, o.matrix)
          mesh.setColorAt(i, col.set(s.c))
        }),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups, studs])

  const sign = model.sign
  const signMap = useMemo(() => sign && signTexture(sign.text), [sign])
  return (
    <group>
      <Instanced count={groups.box.length} geometry={box} material={white} fill={fills.box} />
      <Instanced count={groups.slope.length} geometry={wedge} material={white} fill={fills.slope} />
      <Instanced count={groups.cyl.length} geometry={cylinder} material={white} fill={fills.cyl} />
      <Instanced count={groups.lit.length} geometry={box} material={litMat} fill={fills.lit} />
      <Instanced count={studs.length} geometry={stud} material={white} fill={fills.stud} />
      {sign && signMap && (
        <mesh position={at(sign.x + sign.w / 2, sign.y + sign.h / 2, sign.z - 0.02)} material={toon('#ffffff', signMap)}>
          <planeGeometry args={[sign.w * P, sign.h * PLATE]} />
        </mesh>
      )}
      {model.figs?.map((f, i) => (
        <group key={i} position={at(f.x, 2, f.z)}>
          <Minifig fig={f} />
        </group>
      ))}
    </group>
  )
}

/** Bounce + wobble on hover: a decaying spring kicked by pointer-over. */
function Wobbly({ x, children }: { x: number; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  const kick = useRef(-10)
  const clock = useThree((s) => s.clock)
  useFrame(() => {
    const g = ref.current
    if (!g) return
    const t = clock.elapsedTime - kick.current
    const k = t < 1.6 ? Math.exp(-t * 3) : 0
    g.position.y = Math.abs(Math.sin(t * 12)) * 0.02 * k
    g.rotation.z = Math.sin(t * 15) * 0.06 * k
  })
  const poke = (e: { stopPropagation(): void }) => {
    e.stopPropagation()
    if (clock.elapsedTime - kick.current > 0.8) kick.current = clock.elapsedTime
  }
  return (
    <group position={[x, 0, 0]}>
      <group ref={ref} onPointerOver={poke} onClick={poke}>
        {children}
      </group>
    </group>
  )
}

const BUILDINGS: { name: string; x: number; make: () => Model }[] = [
  { name: 'lego-brownstone', x: -0.36, make: brownstone },
  { name: 'lego-walkup', x: -0.12, make: walkup },
  { name: 'lego-tree', x: 0.065, make: tree },
  { name: 'lego-bookshop', x: 0.29, make: bookshop },
]

export function LegoHouses() {
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    // gentle lamplight flicker on every lit window
    litMat.color.setScalar(0.92 + Math.sin(t * 7) * 0.04 + Math.sin(t * 17.3) * 0.03)
  })
  return (
    <group position={[0, SHELF_TOP, -SHELF.depth / 2 + 0.03]}>
      {BUILDINGS.map((h) => (
        <Wobbly key={h.name} x={h.x}>
          <ModelSlot name={h.name} fallback={<LegoModel make={h.make} />} />
        </Wobbly>
      ))}
    </group>
  )
}
