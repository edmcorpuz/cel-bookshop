import gsap from 'gsap'
import type * as THREE from 'three'

interface Rig {
  outer: THREE.Group // world placement, origin at the bottom of the spine
  inner: THREE.Group // book orientation (spine-out on the shelf, cover-to-camera in hand)
  hinge: THREE.Group // front cover + left page stack
  spine: THREE.Mesh // rounded spine: flattens as the book opens flat
  fans: { p: number }[] // blank pages that flutter when the cover opens
}
interface Pose {
  x: number
  y: number
  z: number
  /** lean back around x, radians */
  tilt?: number
}

/**
 * pull → bring to camera → open → (read). Reverse it to put the book back.
 * Timing: a small push-in before the pull (anticipation) and back.out
 * eases that overshoot and settle.
 */
export function getBookTimeline(rig: Rig, start: Pose & { tilt: number }, read: Pose, onSpeed: (on: boolean) => void) {
  const { outer, inner, hinge, spine, fans } = rig
  outer.position.set(start.x, start.y, start.z)
  outer.rotation.set(0, 0, start.tilt)
  inner.rotation.set(0, Math.PI / 2, 0)
  hinge.rotation.set(0, 0, 0)
  spine.scale.x = 0.42

  const tl = gsap.timeline({ paused: true })
  // 1. pull: nudge in, tilt the top out, slide off the shelf
  tl.to(outer.position, { z: start.z - 0.012, duration: 0.14, ease: 'power1.inOut' })
    .to(outer.rotation, { x: 0.32, z: 0, duration: 0.35, ease: 'back.out(2.2)' })
    .to(outer.position, { z: start.z + 0.3, y: start.y + 0.04, duration: 0.45, ease: 'power2.inOut' }, '<0.12')
    .addLabel('bring')
    // 2. bring to camera, turning cover-up as if caught in both hands
    .to(outer.position, { x: read.x, y: read.y, z: read.z, duration: 0.95, ease: 'back.out(1.25)' }, 'bring')
    .to(outer.rotation, { x: read.tilt ?? 0, duration: 0.95, ease: 'power2.inOut' }, 'bring')
    .to(inner.rotation, { y: 0, duration: 0.95, ease: 'back.out(1.5)' }, 'bring')
    .fromTo(inner.rotation, { z: 0 }, { z: 0.06, duration: 0.45, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 'bring')
    .addLabel('open')
    // 3. open: cover swings on the spine hinge with a little overshoot, pages fan
    .to(hinge.rotation, { y: -Math.PI, duration: 0.95, ease: 'back.out(1.05)' }, 'open')
    .to(spine.scale, { x: 0.02, duration: 0.7, ease: 'power2.inOut' }, 'open')
  fans.forEach((f, i) =>
    tl.to(f, { p: 0.22 - i * 0.05, duration: 0.18, yoyo: true, repeat: 1, ease: 'sine.out' }, `open+=${0.42 + i * 0.07}`),
  )

  const speedFrom = tl.labels.bring + 0.05
  const speedTo = tl.labels.open - 0.15
  let on = false
  tl.eventCallback('onUpdate', () => {
    const t = tl.time()
    const now = t > speedFrom && t < speedTo
    if (now !== on) onSpeed((on = now))
  })
  return tl
}
