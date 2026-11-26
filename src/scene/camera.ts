import { CAMERA, SHELF } from '../config'

export const isPortrait = (aspect: number) => aspect < 0.85

/** Rail limits: the camera only slides along the shelf (and vertically in portrait). */
export function railLimits(aspect: number) {
  const portrait = isPortrait(aspect)
  const x = portrait ? SHELF.width / 2 - 0.25 : SHELF.width / 2 - 0.7
  return { x, yMin: portrait ? -1.15 : -0.35, yMax: portrait ? 0.75 : 0.35 }
}

export function cameraPose(aspect: number, railX: number, railY: number) {
  return {
    x: railX,
    y: CAMERA.eyeHeight + railY,
    z: isPortrait(aspect) ? CAMERA.distancePortrait : CAMERA.distance,
  }
}
