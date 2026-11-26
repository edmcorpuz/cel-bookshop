import { Outlines } from '@react-three/drei'
import { DPR, OUTLINE_PX, PALETTE } from '../config'

/**
 * Inverted-hull ink line (back faces pushed out along creased normals).
 * drei's `screenspace={false}` branch offsets in clip space, so `thickness`
 * is in drawing-buffer pixels and the line stays the same width at any distance.
 * Put it as a child of a <mesh> or <instancedMesh>.
 */
export function Ink({ px = OUTLINE_PX, color = PALETTE.ink }: { px?: number; color?: string }) {
  return <Outlines thickness={px * DPR} color={color} screenspace={false} />
}
