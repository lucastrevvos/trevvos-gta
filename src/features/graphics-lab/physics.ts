import type { Bounds, Point } from './geography'

export type Collider =
  | { id: string; type: 'polygon'; rings: Point[][]; bounds?: Bounds }
  | { id: string; type: 'circle'; center: Point; radius: number }
export type ColliderSource =
  Collider[] | { query: (bounds: Bounds) => Collider[] }
export function colliderBounds(collider: Collider): Bounds {
  if (collider.type === 'circle')
    return {
      minX: collider.center.x - collider.radius,
      maxX: collider.center.x + collider.radius,
      minZ: collider.center.z - collider.radius,
      maxZ: collider.center.z + collider.radius
    }
  const points = collider.rings.flat()
  return {
    minX: Math.min(...points.map((p) => p.x)),
    maxX: Math.max(...points.map((p) => p.x)),
    minZ: Math.min(...points.map((p) => p.z)),
    maxZ: Math.max(...points.map((p) => p.z))
  }
}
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
      return (
        Math.hypot(point.x - a.x - dx * t, point.z - a.z - dz * t) < radius
      )
    })
  )
}
export function moveWithCollisions(
  start: Point,
  dx: number,
  dz: number,
  colliders: ColliderSource,
  bounds: Bounds,
  bodyRadius = PLAYER_RADIUS
) {
  const point = { x: start.x, z: start.z }
  let remaining = { x: dx, z: dz },
    collision: string | null = null,
    boundary = false
  const normals: Point[] = []
  // Static vertical footprints: sweep the entire circular body, including vertices.
  // Continuous TOI, rather than endpoint tests or an X-before-Z preference.
  for (
    let iteration = 0;
    iteration < 6 && Math.hypot(remaining.x, remaining.z) > 1e-9;
    iteration++
  ) {
    let first: SweepHit | null = null
    function consider(hit: SweepHit | null) {
      if (hit && (!first || hit.time < first.time)) first = hit
    }
    // A slide can leave the initial sweep AABB. Query the entire remaining
    // segment again on every contact, expanded by the body's radius + epsilon.
    const radius = bodyRadius + 1e-6
    const candidates = Array.isArray(colliders)
      ? colliders
      : colliders.query({
          minX: Math.min(point.x, point.x + remaining.x) - radius,
          maxX: Math.max(point.x, point.x + remaining.x) + radius,
          minZ: Math.min(point.z, point.z + remaining.z) - radius,
          maxZ: Math.max(point.z, point.z + remaining.z) + radius
        })
    for (const collider of candidates) {
      if (collider.type === 'circle') {
        consider(
          sweepCircle(
            point,
            remaining,
            collider.center,
            bodyRadius + collider.radius,
            collider.id
          )
        )
      } else {
        const box = collider.bounds
        if (
          box &&
          (Math.max(point.x, point.x + remaining.x) <
            box.minX - bodyRadius ||
            Math.min(point.x, point.x + remaining.x) >
              box.maxX + bodyRadius ||
            Math.max(point.z, point.z + remaining.z) <
              box.minZ - bodyRadius ||
            Math.min(point.z, point.z + remaining.z) >
              box.maxZ + bodyRadius)
        )
          continue
        for (const ring of collider.rings)
          for (let i = 0; i < ring.length; i++)
            consider(
              sweepEdge(
                point,
                remaining,
                ring[i],
                ring[(i + 1) % ring.length],
                collider.id,
                bodyRadius
              )
            )
      }
    }
    const planes = [
      { normal: { x: 1, z: 0 }, gap: point.x - bounds.minX - bodyRadius },
      { normal: { x: -1, z: 0 }, gap: bounds.maxX - bodyRadius - point.x },
      { normal: { x: 0, z: 1 }, gap: point.z - bounds.minZ - bodyRadius },
      { normal: { x: 0, z: -1 }, gap: bounds.maxZ - bodyRadius - point.z }
    ]
    for (const { normal, gap } of planes) {
      const approach = dot(remaining, normal)
      if (approach < -1e-10) {
        const time = -gap / approach
        if (time >= -1e-7 && time <= 1)
          consider({ time: Math.max(0, time), normal, id: null })
      }
    }
    // TS cannot infer assignments performed inside consider().
    const hit = first as SweepHit | null
    if (!hit) {
      point.x += remaining.x
      point.z += remaining.z
      break
    }
    if (hit.id === null) boundary = true
    else collision = hit.id
    const travel = Math.max(
      0,
      hit.time - 0.0001 / Math.hypot(remaining.x, remaining.z)
    )
    point.x += remaining.x * travel
    point.z += remaining.z * travel
    remaining = {
      x: remaining.x * (1 - travel),
      z: remaining.z * (1 - travel)
    }
    normals.push(hit.normal)
    for (const normal of normals) remaining = slide(remaining, normal)
  }
  return { point, collision, boundary, normals }
}

interface SweepHit {
  time: number
  normal: Point
  id: string | null
}
const dot = (a: Point, b: Point) => a.x * b.x + a.z * b.z
export function slide(velocity: Point, normal: Point): Point {
  const into = Math.min(0, dot(velocity, normal))
  return {
    x: velocity.x - normal.x * into,
    z: velocity.z - normal.z * into
  }
}
function sweepCircle(
  start: Point,
  delta: Point,
  center: Point,
  radius: number,
  id: string
): SweepHit | null {
  const relative = { x: start.x - center.x, z: start.z - center.z }
  const a = dot(delta, delta),
    b = dot(relative, delta),
    c = dot(relative, relative) - radius * radius
  if (a < 1e-18 || b >= 0) return null
  const discriminant = b * b - a * c
  if (discriminant < 0) return null
  const time = (-b - Math.sqrt(discriminant)) / a
  if (time < -1e-7 || time > 1) return null
  const x = relative.x + delta.x * Math.max(0, time),
    z = relative.z + delta.z * Math.max(0, time)
  const length = Math.hypot(x, z)
  return {
    time: Math.max(0, time),
    normal: { x: x / length, z: z / length },
    id
  }
}
function sweepEdge(
  start: Point,
  delta: Point,
  a: Point,
  b: Point,
  id: string,
  radius: number
): SweepHit | null {
  const x = b.x - a.x,
    z = b.z - a.z,
    length = Math.hypot(x, z)
  if (length < 1e-9) return sweepCircle(start, delta, a, radius, id)
  const tangent = { x: x / length, z: z / length }
  const normal = { x: -tangent.z, z: tangent.x }
  const signed = (start.x - a.x) * normal.x + (start.z - a.z) * normal.z
  const approach = dot(delta, normal)
  let hit: SweepHit | null = null
  for (const side of [-1, 1]) {
    if (approach * side >= -1e-10) continue
    const time = (side * radius - signed) / approach
    if (time < -1e-7 || time > 1) continue
    const along =
      (start.x + delta.x * time - a.x) * tangent.x +
      (start.z + delta.z * time - a.z) * tangent.z
    if (along >= 0 && along <= length)
      hit = {
        time: Math.max(0, time),
        normal: { x: normal.x * side, z: normal.z * side },
        id
      }
  }
  for (const vertex of [a, b]) {
    const end = sweepCircle(start, delta, vertex, radius, id)
    if (end && (!hit || end.time < hit.time)) hit = end
  }
  return hit
}
