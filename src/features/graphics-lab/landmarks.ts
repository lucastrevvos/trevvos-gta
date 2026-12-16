import {
  BoxGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Group,
  Mesh,
  Object3D,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3
} from 'three'
import type { Point } from './geography'
import type { createMaterials } from './materials'
import { archedOpening, bakeUrbanGroup, UrbanBatch } from './urbanGeometry'

export const LANDMARK_IDS = {
  cathedral: 'way/131337293',
  palace: 'way/150819853',
  figueira: 'node/5711754286'
} as const
type Materials = ReturnType<typeof createMaterials>

// The facade's axis comes from actual OSM edges, never from a guessed north/south box.
export function facadeFrame(ring: Point[], first: number, last: number) {
  const a = ring[first],
    b = ring[last],
    length = Math.hypot(b.x - a.x, b.z - a.z)
  return {
    x: (a.x + b.x) / 2,
    z: (a.z + b.z) / 2,
    width: length,
    yaw: Math.atan2(-(b.z - a.z), b.x - a.x)
  }
}
function facadeGroup(frame: ReturnType<typeof facadeFrame>, center: Point) {
  const group = new Group()
  group.position.set(frame.x - center.x, 0, frame.z - center.z)
  group.rotation.y = frame.yaw
  return group
}
function balustrade(
  batch: UrbanBatch,
  m: Materials,
  width: number,
  y: number,
  z: number,
  x = 0
) {
  batch.box(m.trim, x, y, z, width, 0.16, 0.26)
  batch.box(m.trim, x, y + 0.82, z, width, 0.15, 0.3)
  const count = Math.floor(width / 0.36)
  for (let i = 0; i < count; i++) {
    const px = x - width / 2 + ((i + 0.5) * width) / count
    batch.add(
      new CylinderGeometry(0.055, 0.09, 0.62, 6),
      m.trim,
      px,
      y + 0.4,
      z
    )
  }
}
function pediment(
  batch: UrbanBatch,
  m: Materials,
  x: number,
  y: number,
  z: number,
  width: number
) {
  const shape = new Shape([
    new Vector2(-width / 2, 0),
    new Vector2(width / 2, 0),
    new Vector2(0, width * 0.27)
  ])
  batch.add(new ShapeGeometry(shape), m.trim, x, y, z)
  batch.box(m.trim, x, y, z, width + 0.2, 0.18, 0.26)
}
export function decoratePalace(ring: Point[], center: Point, m: Materials) {
  const group = new Group()
  // Every exterior edge keeps its surveyed footprint; facade rhythms are estimates.
  for (let edge = 1; edge < ring.length; edge++) {
    const f = facadeFrame(ring, edge - 1, edge)
    if (f.width < 4) continue
    const face = facadeGroup(f, center),
      b = new UrbanBatch(),
      count = Math.max(1, Math.floor(f.width / 3))
    for (const y of [0.35, 4.25, 8.45, 8.72])
      b.box(
        m.trim,
        0,
        y,
        0.07,
        f.width,
        y === 8.72 ? 0.25 : 0.15,
        y > 8 ? 0.55 : 0.2
      )
    for (let i = 0; i <= count; i++) {
      const x = -f.width / 2 + (i * f.width) / count
      b.box(m.trim, x, 4.25, 0.11, 0.3, 8.2, 0.22)
      for (const y of [0.5, 4.45, 8.1])
        b.box(m.trim, x, y, 0.18, 0.55, 0.22, 0.38)
      // Small volutes/capitals, an original simplification rather than copied sculpture.
      for (const side of [-1, 1])
        b.add(
          new SphereGeometry(0.15, 6, 4),
          m.trim,
          x + side * 0.16,
          8.02,
          0.25
        )
    }
    for (let i = 0; i < count; i++) {
      const x = -f.width / 2 + ((i + 0.5) * f.width) / count
      archedOpening(b, x, 0.65, 0.06, 1.35, 2.8, m.trim, m.door)
      archedOpening(b, x, 5.1, 0.06, 1.4, 2.8, m.trim, m.glass)
      pediment(b, m, x, 3.65, 0.16, 1.8)
      b.box(m.trim, x, 4.9, 0.26, 1.9, 0.17, 0.6)
      if (i % 2 === 0) balustrade(b, m, 1.8, 4.95, 0.53, x)
      // Relief medallion and cornice dentils visible at walking distance.
      b.add(new SphereGeometry(0.14, 6, 4), m.trim, x, 8.18, 0.16)
      for (let k = -2; k <= 2; k++)
        b.box(m.trim, x + k * 0.3, 8.55, 0.2, 0.1, 0.15, 0.23)
    }
    balustrade(b, m, f.width, 8.85, 0.02)
    b.finish(face, 'Palácio · pilastras, arcos e balaustradas aproximados')
    group.add(face)
  }
  const front = facadeGroup(facadeFrame(ring, 2, 4), center),
    crest = new UrbanBatch()
  pediment(crest, m, 0, 9.35, 0.1, 2.8)
  // Abstract urns, intentionally no claim to reproduce allegorical statues/coats of arms.
  for (const x of [-11, -5.5, 5.5, 11]) {
    crest.add(new CylinderGeometry(0.22, 0.12, 0.4, 8), m.trim, x, 9.45, 0)
    crest.add(new SphereGeometry(0.2, 8, 5), m.trim, x, 9.78, 0)
  }
  crest.finish(front, 'Palácio · coroamento simplificado')
  group.add(front)
  group.userData = {
    source: 'visual references / original procedural',
    accuracy:
      'approximate facade; OSM footprint and tagged total height retained'
  }
  return bakeUrbanGroup(group)
}
export function decorateCathedral(ring: Point[], center: Point, m: Materials) {
  const frame = facadeFrame(ring, 0, 1),
    group = facadeGroup(frame, center),
    b = new UrbanBatch()
  const half = frame.width / 2,
    towers = [-half + 3, half - 3]
  // Nave and portico heights are estimates. No architectural survey is available.
  for (const x of towers) {
    b.box(m.church, x, 8.4, -3.1, 5.2, 16.8, 6)
    for (const y of [0.6, 11.9, 16.7, 21.2])
      b.box(m.trim, x, y, -3.1, 5.6, 0.3, 6.3)
    for (const side of [-1, 1])
      b.box(m.trim, x + side * 2.45, 8.5, -0.06, 0.3, 16.7, 0.2)
    archedOpening(b, x, 11.9, 0.02, 2.2, 3.8, m.trim, m.door)
    // Open-looking octagonal lantern: a dark core and separate columns instead of solid blocks.
    b.add(new CylinderGeometry(1.6, 1.8, 4.2, 8), m.door, x, 19.0, -3.1)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      b.add(
        new CylinderGeometry(0.13, 0.17, 3.8, 6),
        m.trim,
        x + Math.sin(a) * 2.0,
        19.0,
        -3.1 + Math.cos(a) * 2.0
      )
    }
    b.add(new CylinderGeometry(2.3, 2.3, 0.3, 8), m.trim, x, 21.15, -3.1)
    const dome = new SphereGeometry(2.25, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)
    b.add(dome, m.trim, x, 21.3, -3.1)
    b.add(new CylinderGeometry(0.42, 0.55, 1.1, 8), m.church, x, 23.8, -3.1)
    b.add(new CylinderGeometry(0, 0.65, 0.9, 8), m.trim, x, 24.7, -3.1)
    b.box(m.metal, x, 25.8, -3.1, 0.12, 1.55, 0.12)
    b.box(m.metal, x, 26.0, -3.1, 0.9, 0.12, 0.12)
  }
  b.box(m.church, 0, 8.1, -0.7, frame.width - 10.3, 16.2, 1.4)
  archedOpening(b, 0, 0.3, 0.04, 3.1, 5.5, m.trim, m.door)
  // Three neoclassical porches and the clock distinguish this facade from a generic church.
  for (const x of [0, ...towers]) {
    if (x !== 0) archedOpening(b, x, 0.3, 0.06, 2.0, 3.8, m.trim, m.door)
    for (const side of [-1, 1]) {
      const cx = x + side * (x === 0 ? 2.05 : 1.55)
      b.add(new CylinderGeometry(0.23, 0.3, 4.4, 8), m.trim, cx, 2.5, 0.17)
      b.box(m.trim, cx, 0.4, 0.15, 0.7, 0.3, 0.6)
      b.box(m.trim, cx, 4.8, 0.15, 0.65, 0.2, 0.65)
    }
    pediment(b, m, x, 5.1, 0.22, x === 0 ? 5.3 : 4.3)
  }
  // Clock is original geometry: no photographed dial, logo or copied ornament.
  const ringClock = new TorusGeometry(1.0, 0.16, 6, 24)
  b.add(ringClock, m.trim, 0, 10.2, 0.17)
  b.add(
    new CylinderGeometry(0.95, 0.95, 0.12, 24).rotateX(Math.PI / 2),
    m.trim,
    0,
    10.2,
    0.08
  )
  b.box(m.metal, 0, 10.5, 0.23, 0.06, 0.65, 0.08)
  b.box(m.metal, 0.25, 10.2, 0.23, 0.55, 0.06, 0.08)
  // Restrained plaster relief around the clock, not a traced historic ornament.
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    b.add(
      new TorusGeometry(0.18, 0.045, 4, 10),
      m.trim,
      Math.sin(a) * 1.55,
      10.2 + Math.cos(a) * 1.55,
      0.14
    )
  }
  balustrade(b, m, frame.width - 5, 15.9, -0.08)
  for (const side of [-1, 1])
    b.box(m.trim, side * 3.1, 9.2, 0.07, 0.23, 7.2, 0.3)
  // Gabled tile roof on the main nave, within the footprint; no fictitious side wings.
  const roofShape = new Shape([
    new Vector2(-7.5, 0),
    new Vector2(7.5, 0),
    new Vector2(0, 3.8)
  ])
  const roof = new Mesh(new ShapeGeometry(roofShape), m.roof)
  roof.position.set(0, 12, -7)
  group.add(roof)
  const roofParts = new UrbanBatch()
  for (const side of [-1, 1]) {
    const panel = new BoxGeometry(8.5, 0.18, 38)
    panel.rotateZ(side * -Math.atan2(3.8, 7.5))
    roofParts.add(panel, m.roof, side * 3.75, 13.9, -26)
  }
  roofParts.finish(group, 'Catedral · telhado estimado')
  b.finish(group, 'Catedral · torres, pórticos e relógio aproximados')
  group.userData = {
    source: 'official cathedral photographs / original procedural',
    accuracy: 'approximate 27m tower silhouette; no measured height'
  }
  return bakeUrbanGroup(group)
}

export function createFigueira(m: Materials, crowns: Object3D[]) {
  const group = new Group(),
    b = new UrbanBatch()
  const supports: Point[] = []
  b.add(new CylinderGeometry(3.55, 3.55, 0.09, 32), m.ground, 0, 0.045, 0)
  const summer = m.summer.length > 0
  function branch(points: Vector3[], radius: number, endScale = 0.30) {
    const curve = new CatmullRomCurve3(points)
    const segments = summer ? 20 : 10, sides = summer ? 12 : 6
    const g = new TubeGeometry(curve, segments, radius, sides, false)
    if (summer) {
      const p = g.attributes.position
      for (let i = 0; i <= segments; i++) {
        const t = i / segments
        const center = curve.getPointAt(t)
        for (let j = 0; j <= sides; j++) {
          const index = i * (sides + 1) + j
          const taper = (1 - t) + endScale * t
          const ridge = 1 + 0.10 * Math.cos((j / sides) * Math.PI * 6 + t * 4)
          const scale = taper * ridge
          p.setXYZ(index,
            center.x + (p.getX(index) - center.x) * scale,
            center.y + (p.getY(index) - center.y) * scale,
            center.z + (p.getZ(index) - center.z) * scale)
        }
      }
      g.computeVertexNormals()
    }
    b.add(g, m.trunk)
  }
  if (summer) {
    // Old figueira: substantial fluted trunk, inside the existing root-bed
    // collider. Shape is interpreted, not a scan or a new measured footprint.
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5
      const x = Math.cos(a), z = Math.sin(a)
      branch([
        new Vector3(x * 0.72, 0.10, z * 0.72),
        new Vector3(x * 0.52, 1.7, z * 0.52),
        new Vector3(x * 0.42, 3.1, z * 0.42),
        new Vector3(x * 1.8, 4.5, z * 1.8)
      ], 0.86, 0.38)
    }
  }
  // Intertwined buttress roots, low spreading limbs and supports, all original estimates.
  for (let i = 0; i < 9; i++) {
    const a = (i * Math.PI * 2) / 9,
      sx = Math.sin(a),
      sz = Math.cos(a)
    branch(
      [
        new Vector3(sx * 3.2, 0.15, sz * 3.2),
        new Vector3(sx * 1.4, 0.45, sz * 1.4),
        new Vector3(sx * 0.6, 2.8, sz * 0.6),
        new Vector3(sx * 1.9, 4.2, sz * 1.9)
      ],
      (summer ? 0.48 : 0.35) + (i % 3) * 0.08
    )
    const reach = 9 + (i % 3) * 1.2
    branch(
      [
        new Vector3(0, 2.5, 0),
        new Vector3(sx * 3, 3.5 + (i % 2), sz * 3),
        new Vector3(sx * reach * 0.75, 4.2, sz * reach * 0.75),
        new Vector3(sx * reach, 6, sz * reach)
      ],
      (summer ? 0.50 : 0.22) + (i % 2) * 0.1
    )
    b.add(
      new CylinderGeometry(0.055, 0.07, 4.1, 6),
      m.metal,
      sx * reach * 0.7,
      2.05,
      sz * reach * 0.7
    )
    supports.push({ x: sx * reach * 0.7, z: sz * reach * 0.7 })
    for (let twig = -1; twig <= 1; twig++) {
      const ta = a + twig * 0.25
      branch(
        [
          new Vector3(sx * 5, 4.2, sz * 5),
          new Vector3(Math.sin(ta) * 8, 6.2, Math.cos(ta) * 8),
          new Vector3(Math.sin(ta) * 11, 7.8, Math.cos(ta) * 11)
        ],
        0.09
      )
      for (let k = 0; k < 3; k++) {
        const leaf = new Object3D(),
          angle = ta + Math.sin(k * 5 + i) * 0.12
        leaf.position.set(
          Math.sin(angle) * (6 + k * 2),
          7.8 + Math.sin(i * 3 + k) * 0.7 + (summer ? (k === 0 ? 2.4 : 0.7) : 0),
          Math.cos(angle) * (6 + k * 2)
        )
        leaf.scale.set(
          2.4 + Math.sin(i) + (summer ? 0.65 : 0),
          summer ? 2.1 : 1.4,
          2.1 + Math.cos(k + i) * 0.4 + (summer ? 0.55 : 0)
        )
        leaf.rotation.set(i * 0.1, angle, k * 0.1)
        crowns.push(leaf)
      }
    }
  }
  if (summer) {
    for (let i = 0; i < 12; i++) {
      const a = i * 2.399963
      const leaf = new Object3D()
      const r = 1.8 + (i % 4) * 1.05
      const x = Math.cos(a) * r, z = Math.sin(a) * r
      const h = 9.1 + Math.sin(i * 1.7) * 1.05
      branch([new Vector3(0, 3.4, 0), new Vector3(x * 0.72, 6.8, z * 0.72), new Vector3(x, h - 1.0, z)], 0.15, 0.22)
      leaf.position.set(x, h, z)
      leaf.scale.set(2.5, 2.0 + (i % 3) * 0.25, 2.4)
      leaf.rotation.y = a
      crowns.push(leaf)
    }
  }
  // Low protective railing around the root bed, not an invented solid wall.
  for (let i = 0; i < 48; i++) {
    const a = (i * Math.PI) / 24,
      x = Math.sin(a) * 3.6,
      z = Math.cos(a) * 3.6
    b.add(new CylinderGeometry(0.025, 0.025, 0.85, 5), m.metal, x, 0.55, z)
    if (i === 0) {
      const rail = new TorusGeometry(3.6, 0.025, 4, 48).rotateX(Math.PI / 2)
      b.add(rail, m.metal, 0, 0.85, 0)
      if (summer) b.add(new TorusGeometry(3.6, 0.025, 4, 48).rotateX(Math.PI / 2), m.metal, 0, 0.30, 0)
    }
  }
  b.finish(group, 'Velha Figueira · raízes, galhos e apoios estimados')
  group.userData = {
    source: 'OSM point / observed silhouette / original procedural',
    accuracy: 'estimated branch, crown and enclosure dimensions'
  }
  return { root: group, supports }
}
