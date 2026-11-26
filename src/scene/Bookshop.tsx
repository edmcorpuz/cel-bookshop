import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { CAMERA, DPR, PALETTE, SHELF } from '../config'
import { useStore } from '../state/store'
import { Bookshelf } from './Bookshelf'
import { cameraPose, railLimits } from './camera'
import { LegoHouses } from './LegoHouses'
import { ModelSlot } from './ModelSlot'
import { Ink } from './Outline'
import { blankTexture } from './textures'
import { toon } from './ToonMaterial'

const clamp = THREE.MathUtils.clamp

/** First-person camera on a rail: slides along the nook, gentle look within limits. */
function CameraRig() {
  const { camera, size, gl } = useThree()
  const look = useRef({ yaw: 0, pitch: 0 })
  const aspect = size.width / size.height

  useEffect(() => {
    const el = gl.domElement
    let drag: { x: number; y: number; x0: number; id: number } | null = null
    const move = (dx: number, dy: number) => {
      const s = useStore.getState()
      if (s.mode !== 'shelf') return
      const l = railLimits(el.clientWidth / el.clientHeight)
      s.setRail(clamp(s.railX + dx, -l.x, l.x), clamp(s.railY + dy, l.yMin, l.yMax))
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        look.current.yaw = -((e.clientX / innerWidth) * 2 - 1) * CAMERA.maxYaw
        look.current.pitch = -((e.clientY / innerHeight) * 2 - 1) * CAMERA.maxPitch
      }
      if (drag?.id === e.pointerId) {
        const k = 1.2 / el.clientHeight
        move(-(e.clientX - drag.x) * k, (e.clientY - drag.y) * k)
        drag.x = e.clientX
        drag.y = e.clientY
      }
    }
    const onDown = (e: PointerEvent) => (drag = { x: e.clientX, y: e.clientY, x0: e.clientX, id: e.pointerId })
    const onUp = (e: PointerEvent) => {
      // swipe while reading turns the page
      const s = useStore.getState()
      if (drag && s.mode === 'reading' && Math.abs(e.clientX - drag.x0) > 60) s.turn(e.clientX < drag.x0 ? 1 : -1)
      drag = null
    }
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      move((e.deltaY + e.deltaX) * 0.0008, 0)
    }
    el.addEventListener('pointerdown', onDown)
    addEventListener('pointermove', onMove)
    addEventListener('pointerup', onUp)
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      el.removeEventListener('pointerdown', onDown)
      removeEventListener('pointermove', onMove)
      removeEventListener('pointerup', onUp)
      el.removeEventListener('wheel', onWheel)
    }
  }, [gl])

  useFrame((_, dt) => {
    const { railX, railY, mode } = useStore.getState()
    const pose = cameraPose(aspect, railX, railY)
    const still = mode !== 'shelf'
    const yaw = still ? 0 : look.current.yaw
    const pitch = still ? 0 : look.current.pitch + CAMERA.basePitch
    // exponential damping: smooth, no overshoot, frame-rate independent
    camera.position.x = THREE.MathUtils.damp(camera.position.x, pose.x, 4, dt)
    camera.position.y = THREE.MathUtils.damp(camera.position.y, pose.y, 4, dt)
    camera.position.z = THREE.MathUtils.damp(camera.position.z, pose.z, 4, dt)
    camera.rotation.order = 'YXZ'
    camera.rotation.y = THREE.MathUtils.damp(camera.rotation.y, yaw, 3, dt)
    camera.rotation.x = THREE.MathUtils.damp(camera.rotation.x, pitch, 3, dt)
  })
  return null
}

/** Flat sprite dust drifting through the lamplight. */
function Dust() {
  const count = 60
  const { geom, seeds } = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const seeds = Array.from({ length: count }, () => [Math.random() * 2.4 - 1.2, Math.random() * 1.6 + 0.7, Math.random() * 1.0 - 0.1, Math.random() * 10])
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    return { geom: g, seeds }
  }, [])
  const mat = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 32
    const x = c.getContext('2d')!
    x.fillStyle = '#fff1c4'
    x.beginPath()
    x.arc(16, 16, 12, 0, Math.PI * 2)
    x.fill()
    return new THREE.PointsMaterial({ size: 0.008, map: new THREE.CanvasTexture(c), transparent: true, alphaTest: 0.5, opacity: 0.8 })
  }, [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 0.1
    const a = geom.attributes.position as THREE.BufferAttribute
    seeds.forEach(([x, y, z, s], i) => a.setXYZ(i, x + Math.sin(t + s) * 0.12, y + Math.sin(t * 0.7 + s * 2) * 0.1, z + Math.cos(t + s) * 0.08))
    a.needsUpdate = true
  })
  return <points geometry={geom} material={mat} />
}

function Lamp() {
  return (
    <group position={[-0.62, 1.98, 0.25]}>
      <mesh position={[0, 0.5, 0]} material={toon(PALETTE.ink)}>
        <cylinderGeometry args={[0.003, 0.003, 1, 6]} />
      </mesh>
      <mesh material={toon(PALETTE.gold)}>
        <coneGeometry args={[0.11, 0.12, 32, 1, true]} />
        <Ink />
      </mesh>
      <mesh position={[0, -0.045, 0]}>
        <sphereGeometry args={[0.032, 20, 12]} />
        <meshBasicMaterial color="#fff2c2" />
      </mesh>
      <pointLight position={[0, -0.1, 0]} intensity={1.6} distance={2.6} decay={1.3} color="#ffd9a0" />
    </group>
  )
}

/** D.B. Management Group poster on the wall; click it to contact Dan. */
function Poster() {
  const map = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 704
    const x = c.getContext('2d')!
    x.fillStyle = PALETTE.navy
    x.fillRect(0, 0, 512, 704)
    // circuit traces, the house motif
    x.strokeStyle = 'rgba(245,197,24,0.25)'
    x.lineWidth = 4
    for (let i = 0; i < 8; i++) {
      x.beginPath()
      x.moveTo(0, 470 + i * 26)
      x.lineTo(140 + i * 30, 470 + i * 26)
      x.lineTo(200 + i * 30, 410 + i * 26)
      x.lineTo(512, 410 + i * 26)
      x.stroke()
    }
    x.fillStyle = PALETTE.gold
    x.fillRect(48, 64, 92, 92)
    x.fillStyle = PALETTE.navy
    x.font = '700 40px "Space Grotesk", sans-serif'
    x.textAlign = 'center'
    x.fillText('D.B.', 94, 124)
    x.textAlign = 'left'
    x.fillStyle = PALETTE.text
    x.font = '700 48px "Space Grotesk", sans-serif'
    ;['The PCB', 'recruiter with', 'a 40-year', 'network'].forEach((l, i) => x.fillText(l, 48, 236 + i * 56))
    x.fillStyle = PALETTE.gold
    x.font = '600 26px "Space Grotesk", sans-serif'
    x.fillText('D.B. MANAGEMENT GROUP', 48, 650)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }, [])
  return (
    <group position={[1.05, 1.42, -SHELF.depth - 0.005]}>
      <mesh
        material={toon('#ffffff', map)}
        onClick={(e) => {
          e.stopPropagation()
          useStore.getState().setPanel('contact')
        }}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <planeGeometry args={[0.4, 0.55]} />
      </mesh>
      <mesh position={[0, 0, -0.012]} material={toon(PALETTE.gold)}>
        <boxGeometry args={[0.43, 0.58, 0.02]} />
        <Ink />
      </mesh>
    </group>
  )
}

function Room() {
  return (
    <group>
      {/* back wall, wainscot with a gold rail, floor */}
      <mesh position={[0, 1.6, -SHELF.depth - 0.03]} material={toon(PALETTE.wall)}>
        <planeGeometry args={[7, 3.2]} />
      </mesh>
      <mesh position={[0, 0.45, -SHELF.depth - 0.02]} material={toon(PALETTE.navyMid)}>
        <planeGeometry args={[7, 0.9]} />
      </mesh>
      <mesh position={[0, 0.9, -SHELF.depth - 0.015]} material={toon(PALETTE.gold)}>
        <boxGeometry args={[7, 0.025, 0.02]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1]} material={toon(PALETTE.floor)}>
        <planeGeometry args={[7, 3]} />
      </mesh>
      {/* night window on the left */}
      <group position={[-1.1, 1.5, -SHELF.depth - 0.02]}>
        <mesh>
          <planeGeometry args={[0.6, 0.85]} />
          <meshBasicMaterial color="#2e4c8a" />
        </mesh>
        <mesh position={[0.15, 0.22, 0.002]}>
          <circleGeometry args={[0.06, 32]} />
          <meshBasicMaterial color="#f7ecc8" />
        </mesh>
        {[
          [0, 0, 0.64, 0.035],
          [0, 0.44, 0.7, 0.05],
          [0, -0.44, 0.7, 0.05],
        ].map(([x, y, w, h], i) => (
          <mesh key={i} position={[x, y, 0.015]} material={toon(PALETTE.woodDark)}>
            <boxGeometry args={[w, h, 0.03]} />
            <Ink />
          </mesh>
        ))}
        {[-0.33, 0, 0.33].map((x) => (
          <mesh key={x} position={[x, 0, 0.015]} material={toon(PALETTE.woodDark)}>
            <boxGeometry args={[0.035, 0.92, 0.03]} />
            <Ink />
          </mesh>
        ))}
      </group>
      <Poster />
    </group>
  )
}

/**
 * Keeps the shader variants the book rig uses compiled from the first frame
 * (page planes are MeshBasic+map, front and back side), so the first click
 * never stalls on a shader compile. Hidden behind the wall.
 */
function Prewarm() {
  const mats = useMemo(() => [THREE.FrontSide, THREE.BackSide].map((side) => new THREE.MeshBasicMaterial({ map: blankTexture(), side })), [])
  return (
    <group position={[0, 0.3, -SHELF.depth - 0.2]} scale={0.01}>
      {mats.map((m, i) => (
        <mesh key={i} material={m}>
          <planeGeometry />
        </mesh>
      ))}
    </group>
  )
}

export default function Bookshop() {
  return (
    <Canvas
      flat
      dpr={DPR}
      camera={{ fov: CAMERA.fov, near: 0.05, far: 20, position: [0, CAMERA.eyeHeight, CAMERA.distance] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.setClearColor(PALETTE.wall)
        if (import.meta.env.DEV) Object.assign(window, { __gl: gl }) // for perf debugging
      }}
      aria-label="3D book nook"
    >
      <ambientLight intensity={1.15} color="#fff1dc" />
      <hemisphereLight args={['#ffe9c4', '#1a2a52', 0.5]} />
      <directionalLight position={[2, 3, 3]} intensity={1.5} color="#fff0d2" />
      <CameraRig />
      <Room />
      <ModelSlot name="lamp" fallback={<Lamp />} />
      <Bookshelf />
      <LegoHouses />
      <Dust />
      <Prewarm />
    </Canvas>
  )
}
