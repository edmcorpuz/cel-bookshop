import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { getBookTimeline } from '../animation/getBookTimeline'
import { CAMERA, OUTLINE_HOVER_PX, PALETTE } from '../config'
import { useStore } from '../state/store'
import { cameraPose } from './camera'
import type { Slot } from './layout'
import { Ink } from './Outline'
import { blankTexture, coverTexture, pageTexture, spineTexture } from './textures'
import { toon } from './ToonMaterial'

const isTap = (e: ThreeEvent<MouseEvent>) => e.delta < 8
const idle = (fn: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(fn) : setTimeout(fn, 1))

/** A closed book standing on the shelf. One box: spine texture faces the camera. */
export function ShelfBook({ slot }: { slot: Slot }) {
  const { book } = slot
  const focused = useStore((s) => s.focusedId === book.id)
  const hidden = useStore((s) => s.activeId === book.id && s.mode !== 'fullscreen')
  const gl = useThree((s) => s.gl)
  const slide = useRef<THREE.Group>(null)
  const materials = useMemo(() => {
    const body = toon(book.spineColor)
    const paper = toon(PALETTE.paper)
    return [body, body, paper, paper, toon('#ffffff', spineTexture(book)), paper] // +x -x +y -y +z(spine) -z
  }, [book])

  // Warm up what the get-the-book animation will need while the user is still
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
    const target = focused ? 0.022 : 0
    if (Math.abs(g.position.z - target) > 1e-5) g.position.z = THREE.MathUtils.damp(g.position.z, target, 10, dt)
  })

  return (
    <group position={[slot.x, slot.y, slot.z]} rotation={[0, 0, slot.tilt]} visible={!hidden}>
      <group ref={slide}>
        <mesh
          position={[0, book.height / 2, -book.depth / 2]}
          material={materials}
          onPointerOver={(e) => {
            e.stopPropagation()
            if (e.pointerType === 'mouse' && useStore.getState().mode === 'shelf') useStore.getState().focus(book.id)
          }}
          onClick={(e) => {
            e.stopPropagation()
            if (isTap(e)) useStore.getState().select(book.id)
          }}
        >
          <boxGeometry args={[book.thickness, book.height, book.depth]} />
          {focused ? <Ink px={OUTLINE_HOVER_PX} color={PALETTE.accent} /> : <Ink />}
        </mesh>
      </group>
    </group>
  )
}

/** A page bent along a curl as it turns. p: 0 = lying on the right, 1 = on the left. */
function FlipPage({ w, h, state, front, back }: { w: number; h: number; state: { p: number }; front: THREE.Material; back: THREE.Material }) {
  const n = 18
  // back face shares the vertices but mirrors u, so one texture per page serves both sides
  const { geom, mirrored } = useMemo(() => {
    const g = new THREE.PlaneGeometry(w, h, n, 1).translate(w / 2, 0, 0)
    const m = new THREE.BufferGeometry()
    m.setAttribute('position', g.attributes.position)
    m.setAttribute('normal', g.attributes.normal) // keeps the same shader variant as other planes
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
  })
  return (
    <group ref={group} visible={false}>
      <mesh geometry={geom} material={front} frustumCulled={false} />
      <mesh geometry={mirrored} material={back} frustumCulled={false} />
    </group>
  )
}

const basic = (map: THREE.Texture, side: THREE.Side = THREE.FrontSide) => new THREE.MeshBasicMaterial({ map, side })

/** The book you are holding: covers, spine, page block, hinge and turning pages. */
export function BookRig({ slot }: { slot: Slot }) {
  const { book } = slot
  const W = book.depth
  const H = book.height
  const T = book.thickness
  const c = 0.004 // cover board thickness
  const outer = useRef<THREE.Group>(null!)
  const inner = useRef<THREE.Group>(null!)
  const hinge = useRef<THREE.Group>(null!)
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

  const mats = useMemo(() => {
    const body = toon(book.spineColor)
    const paper = toon(PALETTE.paper)
    return {
      body,
      paper,
      spine: [body, toon('#ffffff', spineTexture(book)), body, body, body, body], // -x faces the camera on the shelf
      cover: [body, body, body, body, toon('#ffffff', coverTexture(book)), paper],
    }
  }, [book])

  // Page materials live for the whole rig; only their .map changes, so a page
  // turn never creates a material or compiles a shader.
  const pageMats = useMemo(
    () => ({
      left: basic(pageTexture(book, left)),
      right: basic(pageTexture(book, right)),
      flipFront: basic(blankTexture()),
      flipBack: basic(blankTexture(), THREE.BackSide),
      fanFront: basic(blankTexture()),
      fanBack: basic(blankTexture(), THREE.BackSide),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [book],
  )
  useLayoutEffect(() => {
    pageMats.left.map = pageTexture(book, left)
    pageMats.right.map = pageTexture(book, right)
    pageMats.flipFront.map = pageTexture(book, faces[0])
    pageMats.flipBack.map = pageTexture(book, faces[1])
  }, [book, left, right, faces, pageMats])
  useEffect(() => () => Object.values(pageMats).forEach((m) => m.dispose()), [pageMats])

  // draw + upload the rest of the book one page per frame while it flies in
  const pending = useRef<number[]>([])
  useEffect(() => {
    pending.current = book.pages.map((_, i) => i)
  }, [book])
  useFrame(() => {
    const i = pending.current.shift()
    if (i !== undefined) gl.initTexture(pageTexture(book, i))
  })

  // build + play the get-the-book timeline once
  useLayoutEffect(() => {
    const { railX, railY } = useStore.getState()
    const cam = cameraPose(aspect, railX, railY)
    const vh = 2 * Math.tan(THREE.MathUtils.degToRad(CAMERA.fov / 2))
    const d = Math.max(H / (0.72 * vh), (2 * W) / (0.88 * vh * aspect))
    const timeline = getBookTimeline(
      { outer: outer.current, inner: inner.current, hinge: hinge.current, fans: fans.current },
      { x: slot.x, y: slot.y, z: slot.z + 0.022, tilt: slot.tilt },
      { x: cam.x, y: cam.y - H / 2 - 0.01, z: cam.z - d },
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
    flip.current.p = fwd ? 0 : 1
    flipTween.current = gsap.to(flip.current, {
      p: fwd ? 1 : 0,
      duration: 0.8,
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
      <group ref={inner} position={[0, H / 2, 0]}>
        <mesh position={[-c / 2, 0, 0]} material={mats.spine}>
          <boxGeometry args={[c, H, T]} />
          <Ink />
        </mesh>
        <mesh position={[W / 2, 0, -T / 2 + c / 2]} material={mats.body}>
          <boxGeometry args={[W, H, c]} />
          <Ink />
        </mesh>
        <mesh position={[W / 2, 0, 0]} material={mats.paper}>
          <boxGeometry args={[W - 0.006, H - 0.008, T - 2 * c]} />
          <Ink />
        </mesh>
        <mesh position={[W / 2, 0, T / 2 - c + 0.0006]} material={pageMats.right} onClick={turn(1)}>
          <planeGeometry args={[W - 0.006, H - 0.008]} />
        </mesh>
        <group ref={hinge} position={[0, 0, T / 2 - c]}>
          <mesh position={[W / 2, 0, c / 2]} material={mats.cover}>
            <boxGeometry args={[W, H, c]} />
            <Ink />
          </mesh>
          <mesh position={[W / 2, 0, -0.0006]} rotation={[0, Math.PI, 0]} material={pageMats.left} onClick={turn(-1)}>
            <planeGeometry args={[W - 0.006, H - 0.008]} />
          </mesh>
        </group>
        <group position={[0, 0, T / 2 - c + 0.0012]}>
          <FlipPage w={W - 0.006} h={H - 0.008} state={flip.current} front={pageMats.flipFront} back={pageMats.flipBack} />
          {fans.current.map((f, i) => (
            <FlipPage key={i} w={W - 0.006} h={H - 0.008} state={f} front={pageMats.fanFront} back={pageMats.fanBack} />
          ))}
        </group>
      </group>
    </group>
  )
}
