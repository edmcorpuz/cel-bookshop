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
import { toon } from './ToonMaterial'

const clamp = THREE.MathUtils.clamp

/** First-person camera on a rail: slides along the shelf, gentle look within limits. */
function CameraRig() {
  const { camera, size, gl } = useThree()
  const look = useRef({ yaw: 0, pitch: 0 })
  const aspect = size.width / size.height

  useEffect(() => {
    const el = gl.domElement
    let drag: { x: number; y: number; id: number } | null = null
    const limits = () => railLimits(el.clientWidth / el.clientHeight)
    const move = (dx: number, dy: number) => {
      const s = useStore.getState()
      if (s.mode !== 'shelf') return
      const l = limits()
      s.setRail(clamp(s.railX + dx, -l.x, l.x), clamp(s.railY + dy, l.yMin, l.yMax))
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        look.current.yaw = -((e.clientX / innerWidth) * 2 - 1) * CAMERA.maxYaw
        look.current.pitch = -((e.clientY / innerHeight) * 2 - 1) * CAMERA.maxPitch
      }
      if (drag?.id === e.pointerId) {
        const k = 2.2 / el.clientHeight
        move(-(e.clientX - drag.x) * k, (e.clientY - drag.y) * k)
        drag = { x: e.clientX, y: e.clientY, id: e.pointerId }
      }
    }
    const onDown = (e: PointerEvent) => (drag = { x: e.clientX, y: e.clientY, id: e.pointerId })
    const onUp = (e: PointerEvent) => {
      // swipe while reading turns the page
      const s = useStore.getState()
      if (drag && s.mode === 'reading' && Math.abs(e.clientX - drag.x) > 60) s.turn(e.clientX < drag.x ? 1 : -1)
      drag = null
    }
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      move((e.deltaY + e.deltaX) * 0.0015, 0)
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
    const pitch = still ? 0 : look.current.pitch + 0.03
    camera.position.x = THREE.MathUtils.damp(camera.position.x, pose.x, 5, dt)
    camera.position.y = THREE.MathUtils.damp(camera.position.y, pose.y, 5, dt)
    camera.position.z = THREE.MathUtils.damp(camera.position.z, pose.z, 5, dt)
    camera.rotation.order = 'YXZ'
    camera.rotation.y = THREE.MathUtils.damp(camera.rotation.y, yaw, 4, dt)
    camera.rotation.x = THREE.MathUtils.damp(camera.rotation.x, pitch, 4, dt)
  })
  return null
}

/** Flat sprite dust drifting through the window light. */
function Dust() {
  const count = 90
  const ref = useRef<THREE.Points>(null)
  const { geom, seeds } = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const p = new Float32Array(count * 3)
    const seeds = Array.from({ length: count }, () => [Math.random() * 3.6 - 1.8, Math.random() * 2.4 + 0.3, Math.random() * 1.4 - 0.2, Math.random() * 10])
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    return { geom: g, seeds }
  }, [])
  const mat = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 32
    const x = c.getContext('2d')!
    x.fillStyle = '#fff8e0'
    x.beginPath()
    x.arc(16, 16, 12, 0, Math.PI * 2)
    x.fill()
    return new THREE.PointsMaterial({ size: 0.012, map: new THREE.CanvasTexture(c), transparent: true, alphaTest: 0.5, opacity: 0.85 })
  }, [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 0.12
    const a = geom.attributes.position as THREE.BufferAttribute
    seeds.forEach(([x, y, z, s], i) => a.setXYZ(i, x + Math.sin(t + s) * 0.15, y + Math.sin(t * 0.7 + s * 2) * 0.12, z + Math.cos(t + s) * 0.1))
    a.needsUpdate = true
  })
  return <points ref={ref} geometry={geom} material={mat} />
}

function Lamp() {
  return (
    <group position={[1.45, 2.5, 0.35]}>
      <mesh position={[0, 0.4, 0]} material={toon(PALETTE.ink)}>
        <cylinderGeometry args={[0.004, 0.004, 0.8, 4]} />
      </mesh>
      <mesh material={toon(PALETTE.spines[1])}>
        <coneGeometry args={[0.16, 0.16, 20, 1, true]} />
        <Ink />
      </mesh>
      <mesh position={[0, -0.06, 0]}>
        <sphereGeometry args={[0.045, 12, 8]} />
        <meshBasicMaterial color="#fff2c2" />
      </mesh>
      <pointLight position={[0, -0.12, 0]} intensity={1.4} distance={3.5} decay={1.2} color="#ffd9a0" />
    </group>
  )
}

function Room() {
  const shaft = useMemo(() => new THREE.MeshBasicMaterial({ color: '#fff6dc', transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide }), [])
  return (
    <group>
      {/* back wall + wainscot */}
      <mesh position={[0, 1.6, -SHELF.depth - 0.01]} material={toon(PALETTE.wall)}>
        <planeGeometry args={[9, 3.2]} />
      </mesh>
      <mesh position={[0, 0.45, -SHELF.depth]} material={toon('#b8875a')}>
        <planeGeometry args={[9, 0.9]} />
      </mesh>
      {/* floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1]} material={toon(PALETTE.floor)}>
        <planeGeometry args={[9, 3]} />
      </mesh>
      {/* left wall with the window */}
      <group position={[-2.3, 0, 0.6]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 1.6, 0]} material={toon('#dcc296')}>
          <planeGeometry args={[3, 3.2]} />
        </mesh>
        <mesh position={[0, 1.75, 0.01]}>
          <planeGeometry args={[0.9, 1.1]} />
          <meshBasicMaterial color="#fff3cf" />
        </mesh>
        {[
          [0, 1.75, 0.03, 0.05, 1.18],
          [0, 1.75, 0.03, 0.98, 0.05],
          [0, 2.32, 0.03, 0.98, 0.06],
          [0, 1.18, 0.03, 0.98, 0.06],
        ].map(([x, y, z, w, h], i) => (
          <mesh key={i} position={[x, y, z]} material={toon(PALETTE.woodDark)}>
            <boxGeometry args={[w, h, 0.04]} />
            <Ink px={2} />
          </mesh>
        ))}
      </group>
      {/* light shafts from the window: flat, hard-edged, no bloom */}
      <mesh position={[-1.3, 1.25, 0.35]} rotation={[0, 0, -0.65]} material={shaft}>
        <planeGeometry args={[0.55, 2.6]} />
      </mesh>
      <mesh position={[-1.0, 1.15, 0.2]} rotation={[0, 0, -0.65]} material={shaft}>
        <planeGeometry args={[0.25, 2.4]} />
      </mesh>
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
      onCreated={({ gl }) => gl.setClearColor(PALETTE.wall)}
      aria-label="3D bookshelf"
    >
      <ambientLight intensity={1.1} color="#fff1dc" />
      <directionalLight position={[-3, 3.5, 3]} intensity={2.1} color="#fff0d2" />
      <CameraRig />
      <Room />
      <ModelSlot name="lamp" fallback={<Lamp />} />
      <Bookshelf />
      <LegoHouses />
      <Dust />
    </Canvas>
  )
}
