import { useGLTF } from '@react-three/drei'
import { Component, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import { Ink } from './Outline'
import { toonify } from './ToonMaterial'

/** Entry in /public/models/models.json. `file: null` means "use the procedural fallback". */
export interface ModelEntry {
  name: string
  file: string | null
  scale: number
  purpose: string
}

let manifest: Promise<ModelEntry[]> | null = null
const loadManifest = () =>
  (manifest ??= fetch(`${import.meta.env.BASE_URL}models/models.json`)
    .then((r) => (r.ok ? r.json() : { models: [] }))
    .then((j: { models: ModelEntry[] }) => j.models)
    .catch(() => []))

function GLBModel({ url, scale }: { url: string; scale: number }) {
  const { scene } = useGLTF(url)
  // flatten to world-space meshes so each gets toon + an ink hull
  const meshes = useMemo(() => {
    scene.updateMatrixWorld(true)
    const out: THREE.Mesh[] = []
    scene.traverse((o) => (o as THREE.Mesh).isMesh && out.push(o as THREE.Mesh))
    return out
  }, [scene])
  return (
    <group scale={scale}>
      {meshes.map((m) => (
        <mesh
          key={m.uuid}
          geometry={m.geometry}
          material={Array.isArray(m.material) ? m.material.map(toonify) : toonify(m.material)}
          matrixAutoUpdate={false}
          matrix={m.matrixWorld}
        >
          <Ink />
        </mesh>
      ))}
    </group>
  )
}

class Fallback extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  render = () => (this.state.failed ? this.props.fallback : this.props.children)
}

/** Renders the GLB named in models.json if present, else the procedural `fallback`. */
export function ModelSlot({ name, fallback }: { name: string; fallback: ReactNode }) {
  const [entry, setEntry] = useState<ModelEntry | null>(null)
  useEffect(() => {
    loadManifest().then((list) => setEntry(list.find((m) => m.name === name && m.file) ?? null))
  }, [name])
  if (!entry?.file) return <>{fallback}</>
  return (
    <Fallback fallback={fallback}>
      <Suspense fallback={fallback}>
        <GLBModel url={`${import.meta.env.BASE_URL}models/${entry.file}`} scale={entry.scale} />
      </Suspense>
    </Fallback>
  )
}
