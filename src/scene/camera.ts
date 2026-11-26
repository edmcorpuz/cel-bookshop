import { CAMERA, SHELF } from '../config'

export const isPortrait = (aspect: number) => aspect < 0.85

/** Rail limits: the camera only slides a little along the nook (and vertically in portrait). */
export function railLimits(aspect: number) {
  const portrait = isPortrait(aspect)
  return { x: portrait ? SHELF.width / 2 - 0.2 : 0.25, yMin: portrait ? -0.35 : -0.12, yMax: portrait ? 0.2 : 0.12 }
}

export function cameraPose(aspect: number, railX: number, railY: number) {
  return {
    x: railX,
    y: CAMERA.eyeHeight + railY,
    z: isPortrait(aspect) ? CAMERA.distancePortrait : CAMERA.distance,
  }
}
