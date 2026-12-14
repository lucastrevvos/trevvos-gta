// Finite-domain planar faces. Domain edges are computational cuts, NEVER coast.
// OSM land-left in geographic coordinates means right in mirrored local X/Z.
const key = (p) => p.join(',')
const area = (ring) =>
  ring
    .slice(1)
    .reduce((s, p, i) => s + ring[i][0] * p[1] - p[0] * ring[i][1], 0) / 2
export function inside(p, ring) {
  let result = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i],
      b = ring[j]
    if (
      a[1] > p[1] !== b[1] > p[1] &&
      p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]
    )
      result = !result
  }
  return result
}
export const contains = (polygons, p) =>
  polygons.some(
    (poly) => inside(p, poly[0]) && !poly.slice(1).some((r) => inside(p, r))
  )
function clip(a, b, box) {
  let lo = 0,
    hi = 1
  for (const i of [0, 1]) {
    const delta = b[i] - a[i]
    if (!delta) {
      if (a[i] < box[i] || a[i] > box[i + 2]) return null
    } else {
      const ts = [
        (box[i] - a[i]) / delta,
        (box[i + 2] - a[i]) / delta
      ].sort((x, y) => x - y)
      lo = Math.max(lo, ts[0])
      hi = Math.min(hi, ts[1])
      if (lo >= hi) return null
    }
  }
  return [lo, hi].map((t) =>
    t === 0
      ? a
      : t === 1
        ? b
        : a.map((v, i) =>
            Math.max(
              box[i],
              Math.min(box[i + 2], Number((v + (b[i] - v) * t).toFixed(6)))
            )
          )
  )
}
export function coastMask(lines, box, seeds = []) {
  const nodes = new Map(),
    edges = [],
    borders = [[], [], [], []]
  function node(p) {
    const id = key(p)
    if (!nodes.has(id)) nodes.set(id, { p, edges: [] })
    return nodes.get(id)
  }
  function add(a, b, kind) {
    if (key(a) === key(b)) return
    const from = node(a),
      to = node(b)
    if (from.edges.some((e) => e.to === to))
      throw Error('Duplicate/overlapping coast edge')
    const e = { from, to, kind, used: false },
      r = {
        from: to,
        to: from,
        kind: kind === 'land' ? 'water' : null,
        used: false
      }
    e.reverse = r
    r.reverse = e
    from.edges.push(e)
    to.edges.push(r)
    edges.push(e, r)
  }
  function boundary(p) {
    const hits = []
    if (p[0] === box[0]) hits.push(0)
    if (p[1] === box[3]) hits.push(1)
    if (p[0] === box[2]) hits.push(2)
    if (p[1] === box[1]) hits.push(3)
    hits.forEach((i) => borders[i].push(p))
    return hits.length > 0
  }
  for (const line of lines)
    for (let i = 1; i < line.length; i++) {
      const segment = clip(line[i - 1], line[i], box)
      if (segment) {
        add(...segment, 'land')
        segment.forEach(boundary)
      }
    }
  for (const n of nodes.values())
    if (n.edges.length !== 2 && !boundary(n.p))
      throw Error('Unresolved coastline endpoint/branch inside domain')
  const corners = [
    [box[0], box[1]],
    [box[0], box[3]],
    [box[2], box[3]],
    [box[2], box[1]]
  ]
  corners.forEach(boundary)
  for (let side = 0; side < 4; side++) {
    const a = corners[side],
      b = corners[(side + 1) % 4],
      axis = a[0] === b[0] ? 1 : 0,
      sign = Math.sign(b[axis] - a[axis]),
      ps = [
        ...new Map(borders[side].map((p) => [key(p), p])).values()
      ].sort((p, q) => (p[axis] - q[axis]) * sign)
    for (let i = 1; i < ps.length; i++) add(ps[i - 1], ps[i], null)
  }
  for (const n of nodes.values())
    n.edges.sort(
      (a, b) =>
        Math.atan2(a.to.p[1] - n.p[1], a.to.p[0] - n.p[0]) -
        Math.atan2(b.to.p[1] - n.p[1], b.to.p[0] - n.p[0])
    )
  const faces = []
  for (const first of edges) {
    if (first.used) continue
    let e = first
    const ring = [],
      kinds = new Set()
    do {
      if (e.used) throw Error('Invalid planar face')
      e.used = true
      ring.push(e.from.p)
      if (e.kind) kinds.add(e.kind)
      const neighbors = e.to.edges,
        back = neighbors.indexOf(e.reverse)
      e = neighbors[(back + 1) % neighbors.length]
    } while (e !== first)
    ring.push(ring[0])
    if (kinds.size > 1) throw Error('Conflicting coastline orientation')
    const a = ring[0],
      b = ring[1],
      len = Math.hypot(b[0] - a[0], b[1] - a[1]),
      sample = [
        (a[0] + b[0]) / 2 + ((b[1] - a[1]) / len) * 0.001,
        (a[1] + b[1]) / 2 - ((b[0] - a[0]) / len) * 0.001
      ]
    faces.push({
      ring,
      area: area(ring),
      kind: [...kinds][0] ?? null,
      sample
    })
  }
  const outers = faces
    .filter((f) => f.area < -0.000001)
    .map((f) => ({ ...f, rings: [f.ring] }))
  for (const hole of faces.filter((f) => f.area > 0.000001)) {
    const parent = outers
      .filter((f) => inside(hole.sample, f.ring))
      .sort((a, b) => Math.abs(a.area) - Math.abs(b.area))[0]
    if (!parent) continue // The outside of the entire clipping domain.
    if (parent.kind && hole.kind && parent.kind !== hole.kind)
      throw Error('Conflicting nested coast')
    parent.kind ??= hole.kind
    parent.rings.push(hole.ring)
  }
  const result = { land: [], water: [], unknown: [] }
  for (const f of outers) {
    const seed = seeds.find((s) => contains([f.rings], s.point))
    if (seed && f.kind && seed.kind !== f.kind)
      throw Error('Seed contradicts directed coast')
    result[f.kind ?? 'unknown'].push(f.rings)
  }
  return result
}
