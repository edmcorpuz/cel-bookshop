import * as THREE from 'three'

/** 3 hard light bands: shadow / mid / lit. NearestFilter keeps the steps crisp. */
export const gradientMap = (() => {
  const t = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat)
  t.minFilter = t.magFilter = THREE.NearestFilter
  t.generateMipmaps = false
  t.needsUpdate = true
  return t
})()

// Hard-edged rim band: step() instead of a smooth fresnel falloff.
function addRim(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `{
      float rim = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
      outgoingLight += step(0.82, rim) * vec3(0.16, 0.12, 0.08);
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
