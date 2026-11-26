import * as THREE from 'three'

/**
 * 3 light bands: shadow / mid / lit. Each step is a short smoothstep (not a
 * hard nearest-filter jump) so band edges are anti-aliased instead of jaggy,
 * while the bands themselves stay flat.
 */
export const gradientMap = (() => {
  const N = 128
  const levels = [0.62, 0.82, 1]
  const edges = [0.44, 0.64]
  const soft = 0.025
  const s = (e: number, x: number) => Math.min(1, Math.max(0, (x - e + soft) / (2 * soft)))
  const data = new Uint8Array(N)
  for (let i = 0; i < N; i++) {
    const x = i / (N - 1)
    const v = levels[0] + (levels[1] - levels[0]) * s(edges[0], x) + (levels[2] - levels[1]) * s(edges[1], x)
    data[i] = Math.round(v * 255)
  }
  const t = new THREE.DataTexture(data, N, 1, THREE.RedFormat)
  t.minFilter = t.magFilter = THREE.LinearFilter
  t.generateMipmaps = false
  t.needsUpdate = true
  return t
})()

// Rim band: a near-hard edge (4% smoothstep for anti-aliasing), not a soft fresnel falloff.
function addRim(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `{
      float rim = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
      outgoingLight += smoothstep(0.8, 0.84, rim) * vec3(0.12, 0.1, 0.06);
    }
    #include <opaque_fragment>`,
  )
}

const cache = new Map<string, THREE.MeshToonMaterial>()

/** Shared toon material per colour (and optional map). */
export function toon(color: THREE.ColorRepresentation, map?: THREE.Texture | null) {
  const key = `${new THREE.Color(color).getHexString()}:${map?.uuid ?? ''}`
  let m = cache.get(key)
  if (!m) {
    m = new THREE.MeshToonMaterial({ color, gradientMap, map: map ?? null })
    m.onBeforeCompile = addRim
    m.customProgramCacheKey = () => 'toon-rim'
    cache.set(key, m)
  }
  return m
}

/** Swap a GLB's PBR material for toon, keeping only albedo colour/texture. */
export function toonify(src: THREE.Material) {
  const s = src as THREE.MeshStandardMaterial
  return toon(s.color ?? '#ffffff', s.map)
}
