import { Outlines } from '@react-three/drei'
import { DPR, OUTLINE_COLOR, OUTLINE_PX } from '../config'

/**
 * Thin inverted-hull ink line for the cel look. drei's `screenspace={false}`
 * branch offsets in clip space, so `thickness` is in drawing-buffer pixels and
 * the line stays equally thin at any distance. Child of a <mesh>/<instancedMesh>.
 */
export function Ink({ px = OUTLINE_PX }: { px?: number }) {
  if (!px) return null
  return <Outlines thickness={px * DPR} color={OUTLINE_COLOR} screenspace={false} />
}
