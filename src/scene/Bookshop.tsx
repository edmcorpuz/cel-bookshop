import { Environment, Lightformer } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { CAMERA, DPR, PALETTE, SHELF } from '../config'
import { useStore } from '../state/store'
import { pageMaterial } from './Book'
import { Bookshelf } from './Bookshelf'
import { cameraPose, railLimits } from './camera'
import { LegoHouses } from './LegoHouses'
import { mat } from './Materials'
import { ModelSlot } from './ModelSlot'
import { blankTexture, floorTexture, rugTexture, wallpaperTexture } from './textures'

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

/**
 * Every mesh casts and receives soft shadows, including ones mounted later
 * (the book you pick up). A traversal of a few hundred objects is ~0.05 ms.
 */
function ShadowFlags() {
  const scene = useThree((s) => s.scene)
  useFrame(() =>
    scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && !o.userData.noShadow) o.castShadow = o.receiveShadow = true
    }),
  )
  return null
}

function Lights() {
  const target = useMemo(() => new THREE.Object3D(), [])
  return (
    <>
      <hemisphereLight args={['#fff1dc', '#2a3a66', 0.75]} />
      <primitive object={target} position={[0, 1.25, -0.15]} />
      <directionalLight
        position={[1.3, 3.1, 2.4]}
        target={target}
        intensity={2.3}
        color="#fff0d8"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={5}
        shadow-camera-left={-1.4}
        shadow-camera-right={1.4}
        shadow-camera-top={1.4}
        shadow-camera-bottom={-1.4}
        shadow-camera-near={0.5}
        shadow-camera-far={7}
      />
      {/* soft studio reflections for the gold, the LEGO plastic and the page sheen; rendered once, no download */}
      <Environment resolution={256} frames={1} environmentIntensity={0.55}>
        <Lightformer form="rect" intensity={2.2} color="#fff3dd" position={[0, 3, 2]} scale={[5, 2, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#ffe2b0" position={[-3, 1.5, 1]} rotation-y={Math.PI / 2} scale={[3, 2, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#9db4ff" position={[3, 1.5, 0]} rotation-y={-Math.PI / 2} scale={[3, 2, 1]} />
        <Lightformer form="ring" intensity={1.5} color="#ffd9a0" position={[0, 1, 4]} scale={1.5} />
      </Environment>
    </>
  )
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
  const material = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 32
    const x = c.getContext('2d')!
    const g = x.createRadialGradient(16, 16, 0, 16, 16, 16)
    g.addColorStop(0, 'rgba(255,241,196,1)')
    g.addColorStop(1, 'rgba(255,241,196,0)')
    x.fillStyle = g
    x.fillRect(0, 0, 32, 32)
    return new THREE.PointsMaterial({ size: 0.012, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.6 })
  }, [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 0.1
    const a = geom.attributes.position as THREE.BufferAttribute
    seeds.forEach(([x, y, z, s], i) => a.setXYZ(i, x + Math.sin(t + s) * 0.12, y + Math.sin(t * 0.7 + s * 2) * 0.1, z + Math.cos(t + s) * 0.08))
    a.needsUpdate = true
  })
  return <points geometry={geom} material={material} />
}

function Lamp() {
  const shade = useMemo(() => {
    // lathe profile: a smooth bell shade
    const pts = [
      [0.012, 0.09],
      [0.03, 0.085],
      [0.06, 0.05],
      [0.1, 0.0],
      [0.115, -0.03],
      [0.117, -0.035],
    ].map(([x, y]) => new THREE.Vector2(x, y))
    return new THREE.LatheGeometry(pts, 48)
  }, [])
  return (
    <group position={[-0.62, 1.98, 0.25]}>
      <mesh position={[0, 0.55, 0]} material={mat('#1a1a1a', 'matte')}>
        <cylinderGeometry args={[0.0025, 0.0025, 1, 8]} />
      </mesh>
      <mesh position={[0, 0.1, 0]} material={mat(PALETTE.gold, 'metal')}>
        <cylinderGeometry args={[0.016, 0.016, 0.03, 24]} />
      </mesh>
      <mesh geometry={shade} material={mat(PALETTE.gold, 'metal')} />
      <mesh geometry={shade} scale={0.985} userData={{ noShadow: true }}>
        <meshBasicMaterial color="#fff3d6" side={THREE.BackSide} />
      </mesh>
      <mesh position={[0, -0.015, 0]} userData={{ noShadow: true }}>
        <sphereGeometry args={[0.028, 32, 16]} />
        <meshBasicMaterial color="#fff6dc" />
      </mesh>
      <pointLight position={[0, -0.06, 0]} intensity={2.4} distance={3} decay={1.6} color="#ffd9a0" />
    </group>
  )
}

/** D.B. Management Group poster on the wall; click it to contact Dan. */
function Poster() {
  const map = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 768
    c.height = 1056
    const x = c.getContext('2d')!
    x.scale(1.5, 1.5)
    x.fillStyle = PALETTE.navy
    x.fillRect(0, 0, 512, 704)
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
        position={[0, 0, 0.004]}
        material={mat('#ffffff', 'paper', map)}
        onClick={(e) => {
          e.stopPropagation()
          useStore.getState().setPanel('contact')
        }}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <planeGeometry args={[0.4, 0.55]} />
      </mesh>
      <mesh position={[0, 0, -0.008]} material={mat(PALETTE.gold, 'metal')}>
        <boxGeometry args={[0.44, 0.59, 0.022]} />
      </mesh>
    </group>
  )
}

/** A draped curtain: a plane with soft vertical folds. */
function Curtain({ x, w }: { x: number; w: number }) {
  const geom = useMemo(() => {
    const g = new THREE.PlaneGeometry(w, 1.25, 48, 1)
    const p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / w) * Math.PI * 7) * 0.018)
    g.computeVertexNormals()
    return g
  }, [w])
  return (
    <mesh position={[x, 1.42, 0.06]} geometry={geom}>
      <meshStandardMaterial color="#b8933f" roughness={0.95} side={THREE.DoubleSide} />
    </mesh>
  )
}

function Window() {
  const sky = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 64
    c.height = 256
    const x = c.getContext('2d')!
    const g = x.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, '#0f1f45')
    g.addColorStop(1, '#3a5a9a')
    x.fillStyle = g
    x.fillRect(0, 0, 64, 256)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  const wood = mat(PALETTE.woodDark, 'wood')
  return (
    <group position={[-1.1, 0, -SHELF.depth - 0.02]}>
      <mesh position={[0, 1.5, 0]} userData={{ noShadow: true }}>
        <planeGeometry args={[0.6, 0.85]} />
        <meshBasicMaterial map={sky} />
      </mesh>
      <mesh position={[0.15, 1.72, 0.002]} userData={{ noShadow: true }}>
        <circleGeometry args={[0.055, 48]} />
        <meshBasicMaterial color="#f7ecc8" />
      </mesh>
      {[
        [0, 1.5, 0.64, 0.03],
        [0, 1.94, 0.7, 0.05],
        [0, 1.06, 0.7, 0.05],
      ].map(([x, y, w, h], i) => (
        <mesh key={i} position={[x, y, 0.015]} material={wood}>
          <boxGeometry args={[w, h, 0.03]} />
        </mesh>
      ))}
      {[-0.33, 0, 0.33].map((x) => (
        <mesh key={x} position={[x, 1.5, 0.015]} material={wood}>
          <boxGeometry args={[x ? 0.035 : 0.025, 0.92, 0.03]} />
        </mesh>
      ))}
      {/* sill with a little cactus */}
      <mesh position={[0, 1.03, 0.05]} material={wood}>
        <boxGeometry args={[0.8, 0.025, 0.12]} />
      </mesh>
      <mesh position={[0.2, 1.075, 0.06]} material={mat('#c0643a', 'matte')}>
        <cylinderGeometry args={[0.03, 0.024, 0.06, 32]} />
      </mesh>
      <mesh position={[0.2, 1.13, 0.06]} scale={[1, 1.5, 1]} material={mat('#4f8a3e', 'matte')}>
        <sphereGeometry args={[0.025, 32, 16]} />
      </mesh>
      {/* rod + curtains */}
      <mesh position={[0, 2.06, 0.08]} rotation={[0, 0, Math.PI / 2]} material={mat(PALETTE.gold, 'metal')}>
        <cylinderGeometry args={[0.008, 0.008, 1.1, 16]} />
      </mesh>
      <Curtain x={-0.42} w={0.26} />
      <Curtain x={0.42} w={0.26} />
    </group>
  )
}

function Room() {
  const wall = useMemo(() => {
    const t = wallpaperTexture()
    t.repeat.set(14, 6)
    return mat('#ffffff', 'matte', t)
  }, [])
  const floor = useMemo(() => {
    const t = floorTexture()
    t.repeat.set(5, 2.5)
    return mat('#ffffff', 'wood', t)
  }, [])
  return (
    <group>
      <mesh position={[0, 1.6, -SHELF.depth - 0.03]} material={wall}>
        <planeGeometry args={[7, 3.2]} />
      </mesh>
      {/* wainscot, gold chair rail, baseboard */}
      <mesh position={[0, 0.45, -SHELF.depth - 0.02]} material={mat(PALETTE.navyMid, 'wood')}>
        <boxGeometry args={[7, 0.9, 0.012]} />
      </mesh>
      <mesh position={[0, 0.905, -SHELF.depth - 0.01]} material={mat(PALETTE.gold, 'metal')}>
        <boxGeometry args={[7, 0.022, 0.02]} />
      </mesh>
      <mesh position={[0, 0.05, -SHELF.depth - 0.005]} material={mat('#3a2716', 'wood')}>
        <boxGeometry args={[7, 0.1, 0.025]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1]} material={floor}>
        <planeGeometry args={[7, 3]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0.55]} material={mat('#ffffff', 'cloth', rugTexture())}>
        <planeGeometry args={[1.6, 1.1]} />
      </mesh>
      <Window />
      <Poster />
    </group>
  )
}

/**
 * Keeps the shader variants the book rig uses compiled from the first frame
 * (page surfaces, front and back side), so the first click never stalls on a
 * shader compile. Hidden behind the wall.
 */
function Prewarm() {
  const mats = useMemo(() => [pageMaterial(blankTexture()), pageMaterial(blankTexture(), THREE.BackSide)], [])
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
      shadows={{ type: THREE.PCFSoftShadowMap }}
      dpr={DPR}
      camera={{ fov: CAMERA.fov, near: 0.05, far: 20, position: [0, CAMERA.eyeHeight, CAMERA.distance] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.setClearColor(PALETTE.wall)
        gl.toneMapping = THREE.NeutralToneMapping // keeps the brand gold and navy true
        gl.toneMappingExposure = 1.05
        if (import.meta.env.DEV) Object.assign(window, { __gl: gl }) // for perf debugging
      }}
      aria-label="3D book nook"
    >
      <Lights />
      <ShadowFlags />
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
