import {
  BufferGeometry,
  Float32BufferAttribute,
  Shape,
  Path,
  ShapeGeometry,
  Vector2
} from 'three'
import * as pc from 'polygon-clipping'
import type { MultiPolygon, Polygon } from 'polygon-clipping'
import type { Bounds, Point } from './geography'
import { insideRing, type Collider } from './physics'
import { StaticSpatialIndex } from './spatialIndex'
export interface CoastalMask {
  crossings?: { restricted: string; polygon: Polygon; node: string }[]
  waterLevels?: number[]
  land: MultiPolygon
  water: MultiPolygon
  unknown: MultiPolygon
}
export function cutAccessCrossings(
  colliders: Collider[],
  crossings: NonNullable<CoastalMask['crossings']>
): Collider[] {
  return colliders.flatMap<Collider>((c) => {
    if (c.type !== 'polygon') return [c]
    const cuts = crossings
      .filter((p) => c.id.startsWith(`access/${p.restricted}/`))
      .map((p) => p.polygon)
    if (!cuts.length) return [c]
    return pc
      .difference(
        c.rings.map((r) => r.map((p) => [p.x, p.z] as [number, number])),
        ...cuts
      )
      .map((poly, i) => ({
        id: c.id + `/crossing-part/${i}`,
        type: 'polygon' as const,
        rings: poly.map((r) => r.map((p) => ({ x: p[0], z: p[1] })))
      }))
  })
}
export interface CoastalDomain extends CoastalMask {
  coast: [number[], number[]][]
}
export function parseCoastalMask(value: unknown): CoastalMask {
  if (!value || typeof value !== 'object')
    throw Error('Máscara costeira ausente')
  const m = value as CoastalMask
  if (
    m.waterLevels !== undefined &&
    (!Array.isArray(m.waterLevels) ||
      !Array.isArray(m.water) ||
      m.waterLevels.length !== m.water.length ||
      !m.waterLevels.every((n) => Number.isFinite(n)))
  )
    throw Error('Datum de água inválido')
  if (
    m.crossings !== undefined &&
    (!Array.isArray(m.crossings) ||
      m.crossings.length > 256 ||
      !m.crossings.every(
        (c) => c && /^\d+$/.test(c.node) && /^way\/\d+$/.test(c.restricted)
      ))
  )
    throw Error('Travessia costeira inválida')
  for (const polygons of [
    m.land,
    m.water,
    m.unknown,
    ...(m.crossings ?? []).map((c) => [c.polygon])
  ]) {
    if (!Array.isArray(polygons) || polygons.length > 256)
      throw Error('Máscara costeira inválida')
    for (const polygon of polygons) {
      if (!Array.isArray(polygon) || !polygon.length)
        throw Error('Polígono costeiro inválido')
      for (const ring of polygon)
        if (
          !Array.isArray(ring) ||
          ring.length < 4 ||
          ring.length > 20000 ||
          !ring.every(
            (p) =>
              Array.isArray(p) &&
              p.length === 2 &&
              p.every((n) => Number.isFinite(n) && Math.abs(n) < 10000)
          ) ||
          ring[0][0] !== ring.at(-1)![0] ||
          ring[0][1] !== ring.at(-1)![1]
        )
          throw Error('Anel costeiro inválido')
    }
  }
  return m
}
const ringPoints = (ring: number[][]) =>
  ring.map((p) => ({ x: p[0], z: p[1] }))
export const onLand = (mask: CoastalMask, p: Point) =>
  mask.land.some(
    (poly) =>
      insideRing(p, ringPoints(poly[0])) &&
      !poly.slice(1).some((r) => insideRing(p, ringPoints(r)))
  )
export function coastalColliders(mask: CoastalMask): Collider[] {
  return [...mask.water, ...mask.unknown].map((poly, i) => ({
    id: `coast/blocked/${i}`,
    type: 'polygon',
    rings: poly.map(ringPoints)
  }))
}
export function coastalShape(poly: Polygon) {
  const shape = new Shape(poly[0].map((p) => new Vector2(p[0], -p[1])))
  for (const hole of poly.slice(1))
    shape.holes.push(new Path(hole.map((p) => new Vector2(p[0], -p[1]))))
  return new ShapeGeometry(shape)
}
type Edge = [number[], number[]]
const edgeCache = new WeakMap<CoastalMask, StaticSpatialIndex<Edge>>()
function edges(mask: CoastalMask) {
  let index = edgeCache.get(mask)
  if (!index) {
    const es: Edge[] = mask.land.flatMap((poly) =>
      poly.flatMap((r) => r.slice(1).map((p, i) => [r[i], p] as Edge))
    )
    index = new StaticSpatialIndex(es, (e) => ({
      minX: Math.min(e[0][0], e[1][0]),
      maxX: Math.max(e[0][0], e[1][0]),
      minZ: Math.min(e[0][1], e[1][1]),
      maxZ: Math.max(e[0][1], e[1][1])
    }))
    edgeCache.set(mask, index)
  }
  return index
}
/** Clip only terrain/pavement/kerbs. Heights and UVs interpolate the source
 * triangle; the mask never changes the DEM. Interior triangles avoid booleans.
 */
export function clipCoastalGeometry(
  input: BufferGeometry,
  mask?: CoastalMask
) {
  if (
    !mask ||
    (mask.land.length && !mask.water.length && !mask.unknown.length)
  )
    return input
  const g = input.index ? input.toNonIndexed() : input,
    ps = g.attributes.position,
    uv = g.attributes.uv,
    out: number[] = [],
    uvs: number[] = [],
    boundary = edges(mask)
  for (let i = 0; i < ps.count; i += 3) {
    const p = [0, 1, 2].map((k) => ({
        x: ps.getX(i + k),
        y: ps.getY(i + k),
        z: ps.getZ(i + k)
      })),
      box: Bounds = {
        minX: Math.min(...p.map((a) => a.x)),
        maxX: Math.max(...p.map((a) => a.x)),
        minZ: Math.min(...p.map((a) => a.z)),
        maxZ: Math.max(...p.map((a) => a.z))
      },
      hits = boundary.query(box)
    if (!hits.length) {
      if (onLand(mask, p[0]))
        for (let k = 0; k < 3; k++) {
          out.push(p[k].x, p[k].y, p[k].z)
          uvs.push(
            uv?.getX(i + k) ?? p[k].x / 4,
            uv?.getY(i + k) ?? p[k].z / 4
          )
        }
      continue
    }
    const [a, b, c] = p,
      den = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z)
    if (Math.abs(den) < 1e-12) continue
    const intersection = pc.intersection(
      [p.map((a) => [a.x, a.z] as [number, number])],
      mask.land
    )
    for (const poly of intersection) {
      const shape = coastalShape(poly),
        flat = shape.index ? shape.toNonIndexed() : shape,
        at = flat.attributes.position
      for (let j = 0; j < at.count; j++) {
        const x = at.getX(j),
          z = -at.getY(j),
          u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / den,
          v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / den,
          w = 1 - u - v
        out.push(x, u * a.y + v * b.y + w * c.y, z)
        uvs.push(
          uv
            ? u * uv.getX(i) + v * uv.getX(i + 1) + w * uv.getX(i + 2)
            : x / 4,
          uv
            ? u * uv.getY(i) + v * uv.getY(i + 1) + w * uv.getY(i + 2)
            : z / 4
        )
      }
      if (flat !== shape) flat.dispose()
      shape.dispose()
    }
  }
  if (g !== input) g.dispose()
  input.dispose()
  const result = new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(out, 3))
    .setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  result.computeVertexNormals()
  return result
}
