import {
  localPoints,
  type LabData,
  type Point,
  type Bounds
} from './geography'
import {
  blocked,
  insideRing,
  moveWithCollisions,
  type ColliderSource
} from './physics'

export interface PedestrianSupport {
  collisions: ColliderSource
  bounds: Bounds
  ground: (x: number, z: number) => number
}
export interface PedestrianNode extends Point {
  id: string
  source: string
  label: string
  estimated: boolean
  deviation?: number
  links: string[]
}
export interface PedestrianGraph {
  nodes: PedestrianNode[]
  byId: Map<string, PedestrianNode>
  estimatedJoins: number
  destinations?: { id: string; label: string; nodes: string[] }[]
}
export const PEDESTRIAN_RADIUS = 0.3
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export function pedestrianClear(
  a: Point,
  b: Point,
  support: PedestrianSupport
) {
  const r = PEDESTRIAN_RADIUS + 0.04,
    box = support.bounds
  for (const p of [a, b]) {
    if (
      p.x - r < box.minX ||
      p.x + r > box.maxX ||
      p.z - r < box.minZ ||
      p.z + r > box.maxZ
    )
      return false
    const near = {
      minX: p.x - r,
      maxX: p.x + r,
      minZ: p.z - r,
      maxZ: p.z + r
    }
    const list = Array.isArray(support.collisions)
      ? support.collisions
      : support.collisions.query(near)
    if (list.some((c) => blocked(p, c, r))) return false
  }
  const hit = moveWithCollisions(
    a,
    b.x - a.x,
    b.z - a.z,
    support.collisions,
    box,
    r
  )
  if (distance(hit.point, b) > 0.005) return false
  const count = Math.max(1, Math.ceil(distance(a, b)))
  let previous = support.ground(a.x, a.z)
  for (let i = 1; i <= count; i++) {
    const t = i / count,
      next = support.ground(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)
    if (
      !Number.isFinite(next) ||
      !Number.isFinite(previous) ||
      Math.abs(next - previous) > (distance(a, b) / count) * 0.4 + 0.12
    )
      return false
    previous = next
  }
  return true
}

// Resident data only. The iterator lets the session budget preparation across frames.
export function* preparePedestrianGraph(
  data: LabData,
  support: PedestrianSupport,
  center: Point
): Generator<void, PedestrianGraph> {
  const graph: PedestrianGraph = {
    nodes: [],
    byId: new Map(),
    estimatedJoins: 0
  }
  function add(
    p: Point,
    source: string,
    label: string,
    estimated: boolean,
    deviation = 0.7
  ) {
    if (distance(p, center) > 170 || !pedestrianClear(p, p, support))
      return undefined
    const id = `${Math.round(p.x * 5)}:${Math.round(p.z * 5)}`
    const found = graph.byId.get(id)
    if (found) return found
    if (graph.nodes.length >= 1800) return undefined
    const node = {
      ...p,
      id,
      source,
      label,
      estimated,
      deviation,
      links: [] as string[]
    }
    graph.nodes.push(node)
    graph.byId.set(id, node)
    return node
  }
  function link(
    a: PedestrianNode | undefined,
    b: PedestrianNode | undefined
  ) {
    if (
      !a ||
      !b ||
      a === b ||
      a.links.includes(b.id) ||
      !pedestrianClear(a, b, support)
    )
      return
    a.links.push(b.id)
    b.links.push(a.id)
  }
  const grass = data.geography.features.flatMap((f) =>
    f.geometry.type === 'Polygon' &&
    (f.tags.landuse === 'grass' || f.tags.natural === 'water')
      ? [localPoints(data, f.geometry.coordinates[0])]
      : []
  )
  for (const feature of data.geography.features
    .slice()
    .sort((a, b) => a.id.localeCompare(b.id))) {
    const t = feature.tags,
      g = feature.geometry
    if (
      ['private', 'no'].includes(t.access) ||
      ['private', 'no'].includes(t.foot) ||
      t.building ||
      t.indoor
    )
      continue
    const label = t.name || 'Caminho público OSM'
    if (
      g.type === 'LineString' &&
      ['footway', 'pedestrian', 'path'].includes(t.highway)
    ) {
      const taggedWidth = Number.parseFloat(t.width ?? '')
      if (Number.isFinite(taggedWidth) && taggedWidth < 0.75) continue
      const width = Number.isFinite(taggedWidth)
        ? taggedWidth
        : t.highway === 'pedestrian'
          ? 5
          : 2
      const deviation = Math.max(0.05, Math.min(1.2, width / 2 - 0.34))
      const points = localPoints(data, g.coordinates)
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1],
          b = points[i],
          count = Math.max(1, Math.ceil(distance(a, b) / 6))
        let previous: PedestrianNode | undefined
        for (let j = 0; j <= count; j++) {
          const p = {
            x: a.x + ((b.x - a.x) * j) / count,
            z: a.z + ((b.z - a.z) * j) / count
          }
          const next = add(p, feature.id, label, false, deviation)
          link(previous, next)
          previous = next
          if (j % 16 === 0) yield
        }
      }
    } else if (
      g.type === 'Polygon' &&
      (t.highway === 'pedestrian' ||
        (t.leisure === 'park' &&
          ['sett', 'paved', 'paving_stones'].includes(t.surface)))
    ) {
      const rings = g.coordinates.map((r) => localPoints(data, r)),
        ring = rings[0]
      const minX = Math.max(
          center.x - 170,
          Math.min(...ring.map((p) => p.x))
        ),
        maxX = Math.min(center.x + 170, Math.max(...ring.map((p) => p.x)))
      const minZ = Math.max(
          center.z - 170,
          Math.min(...ring.map((p) => p.z))
        ),
        maxZ = Math.min(center.z + 170, Math.max(...ring.map((p) => p.z)))
      const grid = new Map<string, PedestrianNode>()
      // Estimated circulation inside a mapped paved public area, not surveyed paths.
      for (let x = Math.ceil(minX / 8); x * 8 <= maxX; x++) {
        for (let z = Math.ceil(minZ / 8); z * 8 <= maxZ; z++) {
          const p = { x: x * 8, z: z * 8 }
          if (
            !insideRing(p, ring) ||
            rings.slice(1).some((hole) => insideRing(p, hole)) ||
            grass.some((r) => insideRing(p, r))
          )
            continue
          const n = add(p, feature.id, label, true, 1.1)
          if (!n) continue
          grid.set(`${x}:${z}`, n)
          for (const [dx, dz] of [
            [-1, 0],
            [0, -1]
          ]) {
            const other = grid.get(`${x + dx}:${z + dz}`)
            if (
              other &&
              [0.25, 0.5, 0.75].every((v) => {
                const q = {
                  x: p.x + (other.x - p.x) * v,
                  z: p.z + (other.z - p.z) * v
                }
                return (
                  insideRing(q, ring) &&
                  !rings.slice(1).some((hole) => insideRing(q, hole)) &&
                  !grass.some((r) => insideRing(q, r))
                )
              })
            )
              link(n, other)
          }
        }
        yield
      }
    }
    yield
  }
  // Join only sub-metre discontinuities between public paths; never infer a road crossing.
  const cells = new Map<string, PedestrianNode[]>()
  for (const [index, n] of graph.nodes.entries()) {
    const x = Math.floor(n.x / 1.2),
      z = Math.floor(n.z / 1.2)
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        for (const other of cells.get(`${x + dx}:${z + dz}`) ?? [])
          if (distance(n, other) <= 1.2 && !n.links.includes(other.id)) {
            const before = n.links.length
            link(n, other)
            if (before !== n.links.length) graph.estimatedJoins++
          }
    const key = `${x}:${z}`,
      list = cells.get(key) ?? []
    list.push(n)
    cells.set(key, list)
    if (index % 32 === 0) yield
  }
  graph.nodes.forEach((n) => n.links.sort())
  graph.destinations = []
  for (const [id, label] of [
    ['way/130549883', 'Passear pela Praça XV'],
    ['node/5711754286', 'Observar a Velha Figueira'],
    ['way/156314044', 'Visitar o Largo da Alfândega'],
    ['relation/2995576', 'Passear no entorno do Mercado']
  ]) {
    const feature = data.geography.features.find((f) => f.id === id)
    if (!feature) continue
    const raw =
      feature.geometry.type === 'Point'
        ? [feature.geometry.coordinates]
        : feature.geometry.type === 'Polygon'
          ? feature.geometry.coordinates[0]
          : feature.geometry.coordinates
    const points = localPoints(data, raw),
      anchor = {
        x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
        z: points.reduce((sum, p) => sum + p.z, 0) / points.length
      }
    const goals = graph.nodes
      .filter((n) => n.links.length && distance(n, anchor) < 65)
      .sort((a, b) => distance(a, anchor) - distance(b, anchor))
      .slice(0, 8)
    if (goals.length)
      graph.destinations.push({ id, label, nodes: goals.map((n) => n.id) })
    yield
  }
  const paths = new Map<string, PedestrianNode[]>()
  for (const n of graph.nodes)
    if (n.links.length) {
      const list = paths.get(n.source) ?? []
      list.push(n)
      paths.set(n.source, list)
    }
  for (const [id, nodes] of paths)
    if (!graph.destinations.some((d) => d.id === id) && nodes.length > 2)
      graph.destinations.push({
        id,
        label: `Percorrer ${nodes[0].label}`,
        nodes: [nodes[0].id, nodes.at(-1)!.id]
      })
  return graph
}
export function buildPedestrianGraph(
  data: LabData,
  support: PedestrianSupport,
  center: Point
) {
  const build = preparePedestrianGraph(data, support, center)
  let result = build.next()
  while (!result.done) result = build.next()
  return result.value
}
export function pedestrianRoute(
  graph: PedestrianGraph,
  from: string,
  to: string
): string[] {
  if (!graph.byId.has(from) || !graph.byId.has(to)) return []
  const queue = [from],
    previous = new Map<string, string | null>([[from, null]])
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i]
    if (id === to) {
      const route = [id]
      let parent = previous.get(id)
      while (parent) {
        route.push(parent)
        parent = previous.get(parent)
      }
      return route.reverse()
    }
    for (const next of graph.byId.get(id)?.links ?? [])
      if (!previous.has(next)) {
        previous.set(next, id)
        queue.push(next)
      }
  }
  return []
}
