import * as THREE from 'three'

/**
 * Shared PBR materials, cached per colour + finish + map, so hundreds of
 * meshes share a handful of shader programs.
 */
export type Finish = 'matte' | 'cloth' | 'wood' | 'plastic' | 'metal' | 'paper'

const FINISH: Record<Finish, { roughness: number; metalness: number }> = {
  matte: { roughness: 0.8, metalness: 0 },
  cloth: { roughness: 0.92, metalness: 0 },
  wood: { roughness: 0.62, metalness: 0 },
  plastic: { roughness: 0.32, metalness: 0 }, // LEGO ABS sheen
  metal: { roughness: 0.32, metalness: 0.85 },
  paper: { roughness: 0.95, metalness: 0 },
}

const cache = new Map<string, THREE.MeshStandardMaterial>()

export function mat(color: THREE.ColorRepresentation, finish: Finish = 'matte', map?: THREE.Texture | null) {
  const key = `${new THREE.Color(color).getHexString()}:${finish}:${map?.uuid ?? ''}`
  let m = cache.get(key)
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, map: map ?? null, ...FINISH[finish] })
    cache.set(key, m)
  }
  return m
}
