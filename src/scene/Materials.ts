import * as THREE from 'three'
import { brushedTexture, fibreTexture, weaveTexture, woodGrainTexture } from './textures'

/**
 * Shared materials, cached per colour + finish + map, so hundreds of meshes
 * share a handful of shader programs. PBR surfaces (real roughness, metal
 * reflections, soft shadows) with cel-shaded direct light on top.
 */
export type Finish = 'matte' | 'cloth' | 'wood' | 'plastic' | 'metal' | 'paper'

const FINISH: Record<Finish, { roughness: number; metalness: number; detail?: () => THREE.Texture; repeat?: number; bump?: number }> = {
  matte: { roughness: 0.8, metalness: 0, detail: fibreTexture, repeat: 2, bump: 0.6 },
  cloth: { roughness: 0.92, metalness: 0, detail: weaveTexture, repeat: 3, bump: 1.2 },
  wood: { roughness: 0.6, metalness: 0, detail: woodGrainTexture, repeat: 1, bump: 1.6 },
  plastic: { roughness: 0.3, metalness: 0 }, // LEGO ABS: smooth on purpose
  metal: { roughness: 0.35, metalness: 0.85, detail: brushedTexture, repeat: 1, bump: 0.4 },
  paper: { roughness: 0.95, metalness: 0, detail: fibreTexture, repeat: 1, bump: 0.3 },
}

/**
 * Cel shading: the direct (key + lamp) light is quantised into three bands
 * (shadow / mid / lit). Each step is a short smoothstep so the band edges are
 * soft, never jaggy. Ambient + reflections stay smooth, so it still reads 3D.
 */
const CEL = `
float celBand(float x) {
  return 0.18 + 0.42 * smoothstep(0.16, 0.24, x) + 0.4 * smoothstep(0.5, 0.58, x);
}
`
const LIT = THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = celBand( dotNL ) * directLight.color;')
if (LIT === THREE.ShaderChunk.lights_physical_pars_fragment) console.warn('cel shading: three.js lighting chunk changed, bands disabled')

export function celify<T extends THREE.MeshStandardMaterial>(m: T): T {
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${CEL}`)
      .replace('#include <lights_physical_pars_fragment>', LIT)
  }
  m.customProgramCacheKey = () => 'cel'
  return m
}

const cache = new Map<string, THREE.MeshStandardMaterial>()
const details = new Map<string, THREE.Texture>()

function detailFor(finish: Finish) {
  const f = FINISH[finish]
  if (!f.detail) return null
  let t = details.get(finish)
  if (!t) {
    t = f.detail().clone() // own repeat per finish, same GPU upload
    t.repeat.setScalar(f.repeat ?? 1)
    details.set(finish, t)
  }
  return t
}

export function mat(color: THREE.ColorRepresentation, finish: Finish = 'matte', map?: THREE.Texture | null) {
  const key = `${new THREE.Color(color).getHexString()}:${finish}:${map?.uuid ?? ''}`
  let m = cache.get(key)
  if (!m) {
    const f = FINISH[finish]
    const detail = detailFor(finish)
    m = celify(
      new THREE.MeshStandardMaterial({
        color,
        roughness: f.roughness,
        metalness: f.metalness,
        map: map ?? detail,
        bumpMap: detail,
        bumpScale: f.bump ?? 0,
      }),
    )
    cache.set(key, m)
  }
  return m
}
