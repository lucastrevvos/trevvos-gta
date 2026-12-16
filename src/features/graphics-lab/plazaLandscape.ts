import { BufferGeometry, Color, Float32BufferAttribute } from 'three'
import * as pc from 'polygon-clipping'
import type { MultiPolygon, Polygon } from 'polygon-clipping'
import { localPoints, type GeoEntity, type LabData, type Point } from './geography'
import { insideRing } from './physics'

// Visual interpretation only: enclosed areas of the mapped footpath graph are
// candidate planted beds, NOT a surveyed garden map. Never change navigation,
// colliders, elevations or the OSM source to match this artistic layer.
export const PLAZA_ID = 'way/130549883'
export const SUMMER_GARDEN_OFFSET = 0.12
type Pair = [number, number]
const area = (ring: Point[]) =>
  ring.reduce((sum, a, i) => {
    const b = ring[(i + 1) % ring.length]
    return sum + a.x * b.z - b.x * a.z
  }, 0) / 2

export function plazaRings(data: LabData): Point[][] {
  const plaza = data.geography.features.find((f) => f.id === PLAZA_ID)
  return plaza?.geometry.type === 'Polygon'
    ? plaza.geometry.coordinates.map((ring) => localPoints(data, ring))
    : []
}

function polygon(ring: Point[]): Polygon {
  const points: Pair[] = ring.map((p) => [p.x, p.z])
  const a = points[0], b = points.at(-1)!
  if (a[0] !== b[0] || a[1] !== b[1]) points.push(a)
  return [points]
}

function corridor(a: Point, b: Point, half: number): Polygon {
  const length = Math.hypot(b.x - a.x, b.z - a.z)
  const ux = (b.x - a.x) / length, uz = (b.z - a.z) / length
  const nx = -uz * half, nz = ux * half
  return polygon([
    { x: a.x - ux * half + nx, z: a.z - uz * half + nz },
    { x: b.x + ux * half + nx, z: b.z + uz * half + nz },
    { x: b.x + ux * half - nx, z: b.z + uz * half - nz },
    { x: a.x - ux * half - nx, z: a.z - uz * half - nz }
  ])
}

export function inferPlazaBeds(
  data: LabData,
  width: (entity: GeoEntity) => number
): Point[][][] {
  const plaza = plazaRings(data)
  if (!plaza.length) return []
  const inPlaza = (p: Point) =>
    insideRing(p, plaza[0]) && !plaza.slice(1).some((r) => insideRing(p, r))
  const nodes = new Map<string, { p: Point; next: Map<string, string> }>()
  const cuts: Polygon[] = []
  const key = (p: Point) => `${p.x},${p.z}`
  function link(a: Point, b: Point, id: string) {
    const ka = key(a), kb = key(b)
    for (const [k, p, other] of [[ka, a, kb], [kb, b, ka]] as const) {
      let n = nodes.get(k)
      if (!n) {
        n = { p, next: new Map() }
        nodes.set(k, n)
      }
      n.next.set(other, id)
    }
  }
  for (const f of data.geography.features) {
    if (f.geometry.type === 'LineString' &&
        ['footway', 'path', 'pedestrian', 'steps', 'cycleway'].includes(f.tags.highway)) {
      const ps = localPoints(data, f.geometry.coordinates)
      for (let i = 1; i < ps.length; i++) {
        const a = ps[i - 1], b = ps[i]
        if (Math.hypot(a.x - b.x, a.z - b.z) < 0.001) continue
        if (!inPlaza(a) && !inPlaza(b)) continue
        cuts.push(corridor(a, b, width(f) / 2 + 0.55))
        if (f.tags.highway === 'footway' && inPlaza(a) && inPlaza(b))
          link(a, b, f.id)
      }
    } else if (f.geometry.type === 'Polygon' &&
      (f.tags.building || f.tags['building:part'] ||
        ['memorial', 'monument'].includes(f.tags.historic))) {
      const rings = f.geometry.coordinates.map((r) => localPoints(data, r))
      if (rings[0].some(inPlaza))
        cuts.push(rings.map((r) => polygon(r)[0]))
    }
  }
  const ordered = new Map<string, string[]>()
  for (const [k, n] of nodes) {
    ordered.set(k, [...n.next.keys()].sort((a, b) => {
      const p = nodes.get(a)!.p, q = nodes.get(b)!.p
      return Math.atan2(p.z - n.p.z, p.x - n.p.x) -
        Math.atan2(q.z - n.p.z, q.x - n.p.x)
    }))
  }
  const visited = new Set<string>(), result: Point[][][] = []
  for (const [start, neighbours] of ordered) for (const second of neighbours) {
    const path: string[] = [], ids = new Set<string>()
    let u = start, v = second, closed = false
    for (let step = 0; step <= nodes.size * 2; step++) {
      const edge = `${u}|${v}`
      if (visited.has(edge)) {
        closed = u === start && v === second
        break
      }
      visited.add(edge)
      path.push(u)
      ids.add(nodes.get(u)!.next.get(v)!)
      const around = ordered.get(v)!
      const w = around[(around.indexOf(u) + around.length - 1) % around.length]
      u = v
      v = w
    }
    // Keep only simple bounded faces between distinct mapped paths. Exclude
    // the single-loop figueira enclosure and tiny monument enclosures.
    if (!closed || path.length < 3 || new Set(path).size !== path.length || ids.size < 2)
      continue
    const ring = path.map((k) => nodes.get(k)!.p)
    const size = area(ring)
    if (size < 100 || size > 1000) continue
    const face = polygon(ring)
    const clipped: MultiPolygon = pc.intersection(face, plaza.map((r) => polygon(r)[0]))
    const parts = cuts.length && clipped.length ? pc.difference(clipped, ...cuts) : clipped
    for (const part of parts) {
      const rings = part.map((r) => r.map(([x, z]) => ({ x, z })))
      if (Math.abs(area(rings[0])) >= 15) result.push(rings)
    }
  }
  return result
}

// Low groundcover within inferred beds, deterministic and bounded. No new
// tree locations or physical obstacles. One batch for the full plaza owner.
export function summerGroundcover(beds: Point[][][], ground: LabData['ground']) {
  const vertices: number[] = [], colors: number[] = []
  const palette = ['#66844a', '#8da85b', '#496e42'].map((s) => new Color(s))
  let count = 0
  for (const rings of beds) {
    const outer = rings[0]
    const minX = Math.min(...outer.map((p) => p.x))
    const minZ = Math.min(...outer.map((p) => p.z))
    const maxX = Math.max(...outer.map((p) => p.x))
    const maxZ = Math.max(...outer.map((p) => p.z))
    for (let gx = Math.ceil(minX); gx < maxX && count < 2200; gx += 1.15)
      for (let gz = Math.ceil(minZ); gz < maxZ && count < 2200; gz += 1.15) {
        const seed = Math.sin(gx * 71.9 + gz * 31.7) * 43758.5453
        const jitter = seed - Math.floor(seed)
        const p = { x: gx + (jitter - 0.5) * 0.55, z: gz + (0.5 - jitter) * 0.48 }
        if (!insideRing(p, outer) || rings.slice(1).some((r) => insideRing(p, r)))
          continue
        const y = ground(p.x, p.z) + SUMMER_GARDEN_OFFSET
        for (let i = 0; i < 3; i++) {
          const a = jitter * Math.PI * 2 + i * 2.399
          const dx = Math.cos(a), dz = Math.sin(a), w = 0.045
          const h = 0.16 + 0.15 * ((jitter + i * 0.37) % 1)
          vertices.push(
            p.x - dz * w, y, p.z + dx * w,
            p.x + dz * w, y, p.z - dx * w,
            p.x + dx * 0.16, y + h, p.z + dz * 0.16
          )
          const c = palette[(count + i) % palette.length]
          for (const shade of [0.72, 0.72, 1])
            colors.push(c.r * shade, c.g * shade, c.b * shade)
        }
        count++
      }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  return geometry
}
