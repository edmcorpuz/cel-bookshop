import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import * as THREE from 'three'
import { getBookTimeline } from '../animation/getBookTimeline'
import { CAMERA, PALETTE } from '../config'
import type { Book } from '../data/books'
import { useStore } from '../state/store'
import { cameraPose } from './camera'
import type { Slot } from './layout'
import { celify, mat } from './Materials'
import { Ink } from './Outline'
import { blankTexture, coverTexture, pageEdgeTexture, pageTexture, spineTexture, weaveTexture, fibreTexture } from './textures'

const isTap = (e: ThreeEvent<MouseEvent>) => e.delta < 8
const idle = (fn: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(fn) : setTimeout(fn, 1))

// Book construction, in metres
const BOARD = 0.0035 // cover board thickness
const OVERHANG = 0.003 // covers stick out past the pages
const LEFT_SHARE = 0.42 // share of the page block that lies on the left when open
const DIP = 0.0022 // how far a page curves down into the gutter
const LIFT = DIP + 0.0005 // pages float this far above their stack so the dip never sinks into it

/**
 * All the measurements of one book, in the "rig" frame: the spine runs along
 * y at x = 0, pages extend to +x (fore-edge), the front cover faces +z.
 */
function dims(book: Book) {
  const W = book.depth
  const H = book.height
  const T = book.thickness
  const pagesT = T - 2 * BOARD
  const left = pagesT * LEFT_SHARE
  const right = pagesT - left
  const pageW = W - OVERHANG - 0.0015
  return { W, H, T, pagesT, left, right, pageW, pageH: H - 2 * OVERHANG, pageX: 0.0015 + pageW / 2, hingeZ: -T / 2 + BOARD + right }
}

const edgeMats = () => {
  const paper = mat(PALETTE.paper, 'paper')
  // +x fore-edge, -x spine side, ±y head/tail, ±z page faces
  return [mat('#ffffff', 'paper', pageEdgeTexture()), paper, mat('#ffffff', 'paper', pageEdgeTexture(true)), mat('#ffffff', 'paper', pageEdgeTexture(true)), paper, paper]
}

function useBookMaterials(book: Book) {
  return useMemo(() => {
    const cloth = mat(book.spineColor, 'cloth')
    const spineMap = spineTexture(book)
    const spine = celify(new THREE.MeshStandardMaterial({ map: spineMap, roughness: 0.9, bumpMap: weaveTexture(), bumpScale: 1.2 }))
    const spineGlow = celify(
      new THREE.MeshStandardMaterial({ map: spineMap, roughness: 0.9, bumpMap: weaveTexture(), bumpScale: 1.2, emissive: PALETTE.gold, emissiveIntensity: 0.22 }),
    )
    const endpaper = mat('#e9dcc0', 'paper')
    return { cloth, spine, spineGlow, endpaper, edges: edgeMats(), board: [cloth, cloth, cloth, cloth, cloth, endpaper] }
  }, [book])
}

/**
 * The physical book: two cover boards that overhang a page block, and a
 * rounded cloth spine. `split` divides the page block so the rig can open it
 * to a spread (left stack + front cover swing on the hinge).
 */
function BookBody({
  book,
  split,
  glow,
  hinge,
  spine,
  hingeChildren,
  children,
}: {
  book: Book
  split?: boolean
  glow?: boolean
  hinge?: RefObject<THREE.Group | null>
  spine?: RefObject<THREE.Mesh | null>
  hingeChildren?: ReactNode
  children?: ReactNode
}) {
  const d = dims(book)
  const m = useBookMaterials(book)
  const spineGeom = useMemo(() => new THREE.CylinderGeometry(d.T / 2, d.T / 2, d.H, 32, 1, false, Math.PI, Math.PI), [d.T, d.H])
  const front = (
    <mesh position={[d.W / 2, 0, split ? d.left + BOARD / 2 : d.T / 2 - BOARD / 2]} material={m.board}>
      <boxGeometry args={[d.W, d.H, BOARD]} />
        <Ink />
    </mesh>
  )
  return (
    <group>
      <mesh ref={spine} geometry={spineGeom} material={[glow ? m.spineGlow : m.spine, m.cloth, m.cloth]} scale={[0.42, 1, 1]}>
        <Ink />
      </mesh>
      <mesh position={[d.W / 2, 0, -d.T / 2 + BOARD / 2]} material={[m.cloth, m.cloth, m.cloth, m.cloth, m.endpaper, m.cloth]}>
        <boxGeometry args={[d.W, d.H, BOARD]} />
        <Ink />
      </mesh>
      <mesh position={[d.pageX, 0, split ? -d.T / 2 + BOARD + d.right / 2 : 0]} material={m.edges}>
        <boxGeometry args={[d.pageW, d.pageH, split ? d.right : d.pagesT]} />
      </mesh>
      {split ? (
        <group ref={hinge} position={[0, 0, d.hingeZ]}>
          <mesh position={[d.pageX, 0, d.left / 2]} material={m.edges}>
            <boxGeometry args={[d.pageW, d.pageH, d.left]} />
          </mesh>
          {front}
          {hingeChildren}
        </group>
      ) : (
        front
      )}
      {children}
    </group>
  )
}

/** A closed book standing on the shelf, spine to the camera. */
export function ShelfBook({ slot }: { slot: Slot }) {
  const { book } = slot
  const focused = useStore((s) => s.focusedId === book.id)
  const hidden = useStore((s) => s.activeId === book.id && s.mode !== 'fullscreen')
  const gl = useThree((s) => s.gl)
  const slide = useRef<THREE.Group>(null)

  // Warm up what the get-the-book animation needs while the user is still
  // hovering, so the click never waits on canvas drawing or texture upload.
  useEffect(() => {
    if (!focused) return
    const mark = useStore.getState().bookmarks[book.id] ?? 0
    const first = mark - (mark % 2)
    idle(() => [coverTexture(book), pageTexture(book, first), pageTexture(book, first + 1)].forEach((t) => gl.initTexture(t)))
  }, [focused, book, gl])

  useFrame((_, dt) => {
    const g = slide.current
    if (!g) return
    const target = focused ? 0.03 : 0
    if (Math.abs(g.position.z - target) > 1e-5) g.position.z = THREE.MathUtils.damp(g.position.z, target, 9, dt)
  })

  return (
    <group position={[slot.x, slot.y, slot.z]} rotation={[0, 0, slot.tilt]} visible={!hidden}>
      <group
        ref={slide}
        onPointerOver={(e) => {
          e.stopPropagation()
          if (e.pointerType === 'mouse' && useStore.getState().mode === 'shelf') useStore.getState().focus(book.id)
        }}
        onClick={(e) => {
          e.stopPropagation()
          if (isTap(e)) useStore.getState().select(book.id)
        }}
      >
        <group position={[0, book.height / 2, 0]} rotation={[0, Math.PI / 2, 0]}>
          <BookBody book={book} glow={focused} />
        </group>
      </group>
    </group>
  )
}

/** Page surface that dips into the gutter. `gutterAtEnd`: the spine is at u = 1 (left-hand page). */
function pageGeometry(w: number, h: number, gutterAtEnd: boolean) {
  const g = new THREE.PlaneGeometry(w, h, 24, 1)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / w + 0.5
    const fromGutter = gutterAtEnd ? 1 - u : u
    p.setZ(i, -DIP * Math.pow(1 - fromGutter, 5))
  }
  g.computeVertexNormals()
  return g
}

/** A page bent along a curl as it turns. p: 0 = lying on the right, 1 = on the left. */
function FlipPage({ w, h, state, front, back }: { w: number; h: number; state: { p: number }; front: THREE.Material; back: THREE.Material }) {
  const n = 20
  // back face shares the vertices but mirrors u, so one texture per page serves both sides
  const { geom, mirrored } = useMemo(() => {
    const g = new THREE.PlaneGeometry(w, h, n, 1).translate(w / 2, 0, 0)
    const m = new THREE.BufferGeometry()
    m.setAttribute('position', g.attributes.position)
    m.setAttribute('normal', g.attributes.normal) // also keeps the same shader variant as other planes
    const uv = (g.attributes.uv.array as Float32Array).slice()
    for (let i = 0; i < uv.length; i += 2) uv[i] = 1 - uv[i]
    m.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    m.setIndex(g.index)
    return { geom: g, mirrored: m }
  }, [w, h])
  const group = useRef<THREE.Group>(null)
  const pts = useMemo(() => new Float32Array((n + 1) * 2), [])
  useFrame(() => {
    const p = state.p
    if (!group.current) return
    group.current.visible = p > 0.001 && p < 0.999
    if (!group.current.visible) return
    const pos = geom.attributes.position as THREE.BufferAttribute
    const curl = Math.sin(p * Math.PI) * 0.5
    let x = 0
    let z = 0
    for (let j = 0; j < n; j++) {
      const theta = p * Math.PI * (1 - curl * ((j + 0.5) / n)) // outer edge lags: the curl
      x += (w / n) * Math.cos(theta)
      z += (w / n) * Math.sin(theta)
      pts[(j + 1) * 2] = x
      pts[(j + 1) * 2 + 1] = z
    }
    for (let i = 0; i < pos.count; i++) {
      const k = (i % (n + 1)) * 2
      pos.setXYZ(i, pts[k], pos.getY(i), pts[k + 1])
    }
    pos.needsUpdate = true
    geom.computeVertexNormals() // shading follows the curl
  })
  return (
    <group ref={group} visible={false}>
      {/* paper-thin: receives shadows, doesn't cast (avoids a shadow-shader build on the first turn) */}
      <mesh geometry={geom} material={front} frustumCulled={false} userData={{ noCast: true }} />
      <mesh geometry={mirrored} material={back} frustumCulled={false} userData={{ noCast: true }} />
    </group>
  )
}

/** Paper that is lit like everything else but never goes too dark to read. */
export const pageMaterial = (map: THREE.Texture, side: THREE.Side = THREE.FrontSide) =>
  // pages stay smoothly lit (no cel bands) so text is always readable
  new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.28, roughness: 0.95, side, bumpMap: fibreTexture(), bumpScale: 0.5 })

/** The book you are holding: the same body, opened on its hinge, with real pages and page turns. */
export function BookRig({ slot }: { slot: Slot }) {
  const { book } = slot
  const d = dims(book)
  const outer = useRef<THREE.Group>(null!)
  const inner = useRef<THREE.Group>(null!)
  const hinge = useRef<THREE.Group>(null)
  const spine = useRef<THREE.Mesh>(null)
  const fans = useRef([{ p: 0 }, { p: 0 }, { p: 0 }])
  const flip = useRef({ p: 0 })
  const tl = useRef<gsap.core.Timeline | null>(null)
  const flipTween = useRef<gsap.core.Tween | null>(null)
  const gl = useThree((s) => s.gl)
  const aspect = useThree((s) => s.size.width / s.size.height)
  const mode = useStore((s) => s.mode)
  const page = useStore((s) => s.page)
  const [left, setLeft] = useState(page)
  const [right, setRight] = useState(page + 1)
  const [faces, setFaces] = useState<[number, number]>([page + 1, page + 2])
  const shown = useRef(page)

  const coverArt = useMemo(() => mat('#ffffff', 'cloth', coverTexture(book)), [book])
  const geoms = useMemo(() => ({ right: pageGeometry(d.pageW, d.pageH, false), left: pageGeometry(d.pageW, d.pageH, true) }), [d.pageW, d.pageH])

  // Page materials live for the whole rig; only their .map changes, so a page
  // turn never creates a material or compiles a shader.
  const pageMats = useMemo(
    () => ({
      left: pageMaterial(pageTexture(book, left)),
      right: pageMaterial(pageTexture(book, right)),
      flipFront: pageMaterial(blankTexture()),
      flipBack: pageMaterial(blankTexture(), THREE.BackSide),
      fanBack: pageMaterial(blankTexture(), THREE.BackSide),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [book],
  )
  useLayoutEffect(() => {
    const set = (m: THREE.MeshStandardMaterial, t: THREE.Texture) => (m.map = m.emissiveMap = t)
    set(pageMats.left, pageTexture(book, left))
    set(pageMats.right, pageTexture(book, right))
    set(pageMats.flipFront, pageTexture(book, faces[0]))
    set(pageMats.flipBack, pageTexture(book, faces[1]))
  }, [book, left, right, faces, pageMats])
  useEffect(() => () => Object.values(pageMats).forEach((m) => m.dispose()), [pageMats])

  // draw + upload the pages around the open spread, one per frame, so the next
  // turn never waits (books run to hundreds of pages: only the nearby ones)
  const pending = useRef<number[]>([])
  useEffect(() => {
    pending.current = [2, 3, 4, 5, -1, -2].map((d) => page + d).filter((i) => i >= 0 && i < book.pages.length)
  }, [book, page])
  useFrame(() => {
    const i = pending.current.shift()
    if (i !== undefined) gl.initTexture(pageTexture(book, i))
  })

  // build + play the get-the-book timeline once
  useLayoutEffect(() => {
    const { railX, railY } = useStore.getState()
    const cam = cameraPose(aspect, railX, railY)
    const vh = 2 * Math.tan(THREE.MathUtils.degToRad(CAMERA.fov / 2))
    const dist = Math.max(d.H / (0.64 * vh), (2 * d.W) / (0.84 * vh * aspect))
    const timeline = getBookTimeline(
      { outer: outer.current, inner: inner.current, hinge: hinge.current!, spine: spine.current!, fans: fans.current },
      { x: slot.x, y: slot.y, z: slot.z + 0.03, tilt: slot.tilt },
      // tilted back like a book held in your lap, so the page edges and boards show
      { x: cam.x, y: cam.y - d.H / 2 - 0.035, z: cam.z - dist, tilt: -0.24 },
      (speedLines) => useStore.setState({ speedLines }),
    )
    timeline.eventCallback('onComplete', () => useStore.getState().finishOpening())
    timeline.eventCallback('onReverseComplete', () => useStore.getState().finishClosing())
    timeline.play()
    tl.current = timeline
    return () => {
      timeline.kill()
      flipTween.current?.kill()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (mode !== 'closing' || !tl.current) return
    flipTween.current?.progress(1)
    tl.current.timeScale(1.3).reverse()
  }, [mode])

  // page turns: animate from the spread on screen to the one in the store
  useEffect(() => {
    const from = shown.current
    const to = page
    if (from === to) return
    flipTween.current?.progress(1).kill()
    shown.current = to
    const fwd = to > from
    setFaces(fwd ? [from + 1, to] : [to + 1, from])
    if (fwd) setRight(to + 1)
    else setLeft(to)
    // start just inside the visible range: at exactly 0 or 1 the turning page is hidden,
    // and for one frame the newly placed page underneath would flash through
    flip.current.p = fwd ? 0.002 : 0.998
    flipTween.current = gsap.to(flip.current, {
      p: fwd ? 1 : 0,
      duration: 0.85,
      ease: 'power2.inOut',
      onComplete: () => (fwd ? setLeft(to) : setRight(to + 1)),
    })
  }, [page])

  const turn = (dir: 1 | -1) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (isTap(e)) useStore.getState().turn(dir)
  }

  return (
    <group ref={outer}>
      <group ref={inner} position={[0, d.H / 2, 0]}>
        <BookBody
          book={book}
          split
          hinge={hinge}
          spine={spine}
          hingeChildren={
            <>
              {/* cover art sits on the front board */}
              <mesh position={[d.W / 2 + 0.0002, 0, d.left + BOARD + 0.0002]} material={coverArt}>
                <planeGeometry args={[d.W - 0.002, d.H - 0.002]} />
              </mesh>
              {/* left-hand page: faces the right page while closed, faces up once open */}
              <mesh position={[d.pageX, 0, -LIFT]} rotation={[0, Math.PI, 0]} geometry={geoms.left} material={pageMats.left} onClick={turn(-1)} />
            </>
          }
        >
          <mesh position={[d.pageX, 0, d.hingeZ + LIFT]} geometry={geoms.right} material={pageMats.right} onClick={turn(1)} />
          <group position={[0.0015, 0, d.hingeZ + LIFT + 0.0006]}>
            <FlipPage w={d.pageW} h={d.pageH} state={flip.current} front={pageMats.flipFront} back={pageMats.flipBack} />
            {/* the fanning pages wear the right-hand page, so the flutter never blanks out the text */}
            {fans.current.map((f, i) => (
              <FlipPage key={i} w={d.pageW} h={d.pageH} state={f} front={pageMats.right} back={pageMats.fanBack} />
            ))}
          </group>
        </BookBody>
      </group>
    </group>
  )
}
