import type { Bounds, Point } from './geography'

export type Collider =
  | { id: string; type: 'polygon'; rings: Point[][]; bounds?: Bounds }
  | { id: string; type: 'circle'; center: Point; radius: number }
export const PLAYER_RADIUS = 0.32
export function insideRing(point: Point, ring: Point[]) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i],
      b = ring[j]
    if (
      a.z > point.z !== b.z > point.z &&
      point.x < ((b.x - a.x) * (point.z - a.z)) / (b.z - a.z) + a.x
    )
      inside = !inside
  }
  return inside
}
export function blocked(
  point: Point,
  collider: Collider,
  radius = PLAYER_RADIUS
) {
  if (collider.type === 'circle')
    return (
      Math.hypot(point.x - collider.center.x, point.z - collider.center.z) <
      radius + collider.radius
    )
  if (
    collider.bounds &&
    (point.x < collider.bounds.minX - radius ||
      point.x > collider.bounds.maxX + radius ||
      point.z < collider.bounds.minZ - radius ||
      point.z > collider.bounds.maxZ + radius)
  )
    return false
  if (
    insideRing(point, collider.rings[0]) &&
    !collider.rings.slice(1).some((ring) => insideRing(point, ring))
  )
    return true
  return collider.rings.some((ring) =>
    ring.some((a, i) => {
      const b = ring[(i + 1) % ring.length]
      const dx = b.x - a.x,
        dz = b.z - a.z
      const t = Math.max(
        0,
        Math.min(
          1,
          ((point.x - a.x) * dx + (point.z - a.z) * dz) /
            (dx * dx + dz * dz || 1)
        )
      )
      return Math.hypot(point.x - a.x - dx * t, point.z - a.z - dz * t) < radius
    })
  )
}
export function moveWithCollisions(
  start: Point,
  dx: number,
  dz: number,
  colliders: Collider[],
  bounds: Bounds
) {
  let point = { ...start },
    collision: string | null = null,
    boundary = false
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12))
  function canMove(next: Point) {
    if (
      next.x < bounds.minX + PLAYER_RADIUS ||
      next.x > bounds.maxX - PLAYER_RADIUS ||
      next.z < bounds.minZ + PLAYER_RADIUS ||
      next.z > bounds.maxZ - PLAYER_RADIUS
    ) {
      boundary = true
      return false
    }
    const hit = colliders.find((collider) => blocked(next, collider))
    if (hit) {
      collision = hit.id
      return false
    }
    return true
  }
  for (let step = 0; step < steps; step++) {
    const x = { x: point.x + dx / steps, z: point.z }
    if (canMove(x)) point = x
    const z = { x: point.x, z: point.z + dz / steps }
    if (canMove(z)) point = z
  }
  return { point, collision, boundary }
}
