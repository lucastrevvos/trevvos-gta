import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  MeshStandardMaterial,
  Shape,
  ExtrudeGeometry,
  Vector2,
  CylinderGeometry,
  SphereGeometry
} from 'three'
import type { Point } from './geography'
import type { createMaterials } from './materials'
import { UrbanBatch } from './urbanGeometry'

export const EQUIPMENT = {
  'way/985862702': {
    kind: 'police',
    frontEdge: 2,
    height: 3.35,
    confidence: 'exterior histórico 2018; estado atual não vistoriado'
  },
  'way/673893585': {
    kind: 'newsstand',
    frontEdge: 1,
    height: 3.2,
    confidence: 'referência Cotidiano UFSC 2026; medidas aproximadas'
  },
  'way/673893584': {
    kind: 'florist',
    frontEdge: 1,
    height: 3.3,
    confidence: 'foto PMF/Florabel; associação comercial provável'
  }
} as const
type Materials = ReturnType<typeof createMaterials>

/** OSM edge selects orientation, never image pixels or a manually moved footprint. */
export function equipmentFrame(ring: Point[], edge: number) {
  const area = ring
    .slice(1)
    .reduce((n, p, i) => n + ring[i].x * p.z - p.x * ring[i].z, 0)
  const [a, b] =
    area > 0 ? [ring[edge + 1], ring[edge]] : [ring[edge], ring[edge + 1]]
  const width = Math.hypot(b.x - a.x, b.z - a.z),
    u = { x: (b.x - a.x) / width, z: (b.z - a.z) / width },
    out = { x: -u.z, z: u.x },
    front = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }
  const depth = Math.max(
    ...ring.map((p) => -(p.x - front.x) * out.x - (p.z - front.z) * out.z)
  )
  return { width, depth, front, u, out, yaw: Math.atan2(-u.z, u.x) }
}

/** Original exterior studies. No copied photos/textures/logos or operational interiors. */
export function createEquipmentModel(
  id: string,
  ring: Point[],
  ground: (x: number, z: number) => number,
  m: Materials
) {
  if (!Object.hasOwn(EQUIPMENT, id)) return null
  const spec = EQUIPMENT[id as keyof typeof EQUIPMENT],
    f = equipmentFrame(ring, spec.frontEdge)
  const center = {
    x:
      (Math.min(...ring.map((p) => p.x)) +
        Math.max(...ring.map((p) => p.x))) /
      2,
    z:
      (Math.min(...ring.map((p) => p.z)) +
        Math.max(...ring.map((p) => p.z))) /
      2
  }
  const base = ground(f.front.x, f.front.z) + 0.18,
    root = new Group(),
    face = new Group(),
    batch = new UrbanBatch(),
    w = f.width,
    d = f.depth
  root.name = id
  root.position.set(center.x, base, center.z)
  root.userData = {
    entityId: id,
    detail: 'specific-equipment',
    equipment: spec.kind,
    heightSource: `${spec.height} m: estimativa visual`,
    accuracy: spec.confidence,
    settlement:
      'datum do acesso +0,18 m; saias seguem DEM, sem alterar terreno'
  }
  face.position.set(f.front.x - center.x, 0, f.front.z - center.z)
  face.rotation.y = f.yaw
  root.add(face)
  const floor = (x: number, z: number) =>
    ground(
      f.front.x + x * f.u.x + z * f.out.x,
      f.front.z + x * f.u.z + z * f.out.z
    ) +
    0.12 -
    base
  const quad = (points: number[][], mat: MeshStandardMaterial) => {
    const g = new BufferGeometry().setAttribute(
      'position',
      new Float32BufferAttribute(
        [0, 1, 2, 0, 2, 3].flatMap((i) => points[i]),
        3
      )
    )
    g.setAttribute(
      'uv',
      new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2)
    )
    g.computeVertexNormals()
    batch.add(g, mat)
  }
  const wall = (
    ax: number,
    az: number,
    bx: number,
    bz: number,
    top: number,
    mat: MeshStandardMaterial
  ) =>
    quad(
      [
        [ax, floor(ax, az) - 0.06, az],
        [bx, floor(bx, bz) - 0.06, bz],
        [bx, top, bz],
        [ax, top, az]
      ],
      mat
    )
  const post = (
    x: number,
    z: number,
    top: number,
    mat: MeshStandardMaterial,
    size = 0.1
  ) => {
    const y = floor(x, z)
    batch.box(mat, x, (y + top) / 2, z, size, top - y, size)
  }
  const panel = (
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    mat: MeshStandardMaterial
  ) => batch.box(mat, x, y, z, width, height, 0.07)
  const rear = -d + 0.08,
    left = -w / 2 + 0.08,
    right = w / 2 - 0.08
  if (spec.kind === 'police') {
    // Flat parapet, dark lower course and one visible public-facing entrance.
    const h = spec.height - 0.15
    for (const [a, b, c, e] of [
      [left, -0.06, right, -0.06],
      [right, -0.06, right, rear],
      [right, rear, left, rear],
      [left, rear, left, -0.06]
    ]) {
      wall(a, b, c, e, h, m.equipmentStucco)
      wall(a, b, c, e, 0.85, m.equipmentBrown)
    }
    batch.box(m.equipmentStucco, 0, h + 0.09, -d / 2, w, 0.18, d)
    batch.box(
      m.equipmentMetal,
      0,
      h + 0.2,
      -d / 2,
      w - 0.15,
      0.04,
      d - 0.15
    )
    panel(0.65, 1.2, 0.005, 2.15, 2.28, m.equipmentMetal)
    panel(0.65, 1.2, 0.055, 1.92, 2.05, m.equipmentGlass)
    for (const x of [-0.33, 0.32, 0.97, 1.62])
      panel(x, 1.2, 0.105, 0.045, 2.1, m.equipmentMetal)
    panel(0.65, 2.4, 0.07, 2.18, 0.12, m.equipmentStucco)
    panel(-w * 0.31, 2.05, 0.04, 1.35, 0.55, m.equipmentMetal)
    panel(-w * 0.31, 2.05, 0.09, 1.15, 0.38, m.equipmentGlass)
    // Unmarked light fascia: no official seal, logo, cameras or security details.
    panel(0.65, 2.78, 0.03, 2.8, 0.48, m.equipmentStucco)
  } else if (spec.kind === 'newsstand') {
    const front = -Math.min(1.25, d * 0.25),
      h = 2.62,
      curve = (z: number) =>
        spec.height - 0.26 + 0.26 * Math.sin((Math.PI * (z + d)) / d)
    wall(left, rear, right, rear, h, m.equipmentMetal)
    wall(left, front, left, rear, h, m.equipmentMetal)
    wall(right, rear, right, front, h, m.equipmentMetal)
    for (let x = left + 0.5; x < right; x += 0.8)
      panel(x, 1.25, rear - 0.012, 0.025, 2.4, m.metal)
    // Recessed service opening with framed exterior displays, no modeled interior.
    panel(0, 1.35, front - 0.35, w - 0.35, 2.45, m.equipmentGlass)
    for (const x of [left, right, -w * 0.25, w * 0.25])
      post(x, front, curve(front), m.equipmentMetal, 0.14)
    for (const x of [left, right])
      post(x, rear, curve(rear), m.equipmentMetal, 0.12)
    batch.box(m.equipmentMetal, 0, h - 0.07, front, w, 0.22, 0.12)
    for (const y of [2.35, 2.46, 2.57])
      batch.box(m.equipmentMetal, 0, y, front + 0.025, w * 0.49, 0.04, 0.05)
    for (const sign of [-1, 1]) {
      const x = sign * w * 0.35
      panel(x, 1.28, front + 0.03, w * 0.21, 2.25, m.equipmentMetal)
      panel(
        x,
        1.3,
        front + 0.075,
        w * 0.18,
        1.9,
        sign > 0 ? m.equipmentAccent : m.equipmentGlass
      )
    }
    const counterY = 0.86
    batch.box(
      m.equipmentMetal,
      -w * 0.055,
      counterY,
      front + 0.12,
      w * 0.43,
      0.09,
      0.48
    )
    for (let i = 0; i < 12; i++) {
      const x = -w * 0.22 + (i % 6) * w * 0.065,
        y = counterY + 0.22 + Math.floor(i / 6) * 0.38
      panel(
        x,
        y,
        front + 0.04,
        w * 0.055,
        0.29,
        i % 3 === 0
          ? m.equipmentPaper
          : i % 3 === 1
            ? m.equipmentAccent
            : m.equipmentCanopy
      )
    }
    // Curved green canopy with narrow repeated structural ribs, contained in OSM envelope.
    const segments = 16
    for (let i = 0; i < segments; i++) {
      const za = -d + (i * d) / segments,
        zb = -d + ((i + 1) * d) / segments
      quad(
        [
          [left, curve(za), za],
          [right, curve(za), za],
          [right, curve(zb), zb],
          [left, curve(zb), zb]
        ],
        m.equipmentCanopy
      )
    }
    for (let x = left; x <= right + 0.01; x += (right - left) / 7) {
      const pts = []
      for (let i = 0; i <= segments; i++) {
        const z = -d + (i * d) / segments
        pts.push(new Vector2(-z, curve(z) + 0.035))
      }
      for (let i = segments; i >= 0; i--) {
        const z = -d + (i * d) / segments
        pts.push(new Vector2(-z, curve(z) - 0.025))
      }
      const rib = new ExtrudeGeometry(new Shape(pts), {
        depth: 0.045,
        bevelEnabled: false
      })
      rib.rotateY(Math.PI / 2)
      batch.add(rib, m.equipmentMetal, x)
    }
    for (const z of [0, -d])
      batch.box(m.equipmentMetal, 0, curve(z), z, w, 0.09, 0.09)
    // Rounded exterior corner cover and ventilation-like panel rhythms, not copied advertising.
    batch.add(
      new CylinderGeometry(0.13, 0.13, 2.5, 10),
      m.equipmentMetal,
      right - 0.1,
      1.35,
      front - 0.1
    )
  } else {
    // Observed rounded fascia and planted roof; back/sides without invented openings.
    const h = 2.72,
      r = Math.min(0.7, d * 0.12),
      shape = new Shape()
    shape.moveTo(left + r, -0.06)
    shape.lineTo(right - r, -0.06)
    shape.quadraticCurveTo(right, -0.06, right, r)
    shape.lineTo(right, d - r)
    shape.quadraticCurveTo(right, d, right - r, d)
    shape.lineTo(left + r, d)
    shape.quadraticCurveTo(left, d, left, d - r)
    shape.lineTo(left, r)
    shape.quadraticCurveTo(left, 0, left + r, -0.06)
    const cap = new ExtrudeGeometry(shape, {
      depth: 0.34,
      bevelEnabled: false,
      curveSegments: 8
    })
    cap.rotateX(-Math.PI / 2)
    batch.add(cap, m.equipmentStucco, 0, h, 0)
    wall(left, -d * 0.15, left, rear, h, m.equipmentBrown)
    wall(left, rear, right, rear, h, m.equipmentBrown)
    wall(right, rear, right, -d * 0.15, h, m.equipmentBrown)
    panel(0, 1.25, -d * 0.55, w * 0.82, 2.45, m.equipmentGlass)
    for (const x of [left + 0.35, -w * 0.22, w * 0.22, right - 0.35])
      post(x, -0.3, h, m.equipmentBrown, 0.24)
    // A continuous planted edge, not isolated ornamental balls; disposition is estimated.
    for (let i = 0; i < 72; i++) {
      const x = left + 0.35 + ((i % 36) * (w - 0.7)) / 35,
        z = i < 36 ? -0.32 : -d + 0.32
      batch.add(
        new SphereGeometry(0.34 + Math.sin(i * 2.4) * 0.06, 7, 4),
        m.equipmentFoliage,
        x,
        h + 0.3 + Math.sin(i) * 0.09,
        z
      )
    }
    for (let i = 0; i < 12; i++) {
      const x = -w * 0.39 + (i % 6) * w * 0.15,
        z = -0.25 - Math.floor(i / 6) * 0.55,
        y = floor(x, z)
      batch.add(
        new CylinderGeometry(0.2, 0.13, 0.42, 8),
        m.equipmentBrown,
        x,
        y + 0.21,
        z
      )
      for (let j = 0; j < 3; j++) {
        batch.add(
          new CylinderGeometry(0.014, 0.014, 0.6, 5),
          m.equipmentFoliage,
          x,
          y + 0.63,
          z
        )
        const leaf = new SphereGeometry(0.15, 6, 3)
        leaf.scale(0.7, 1.6, 0.4)
        leaf.rotateZ(j * 0.65)
        batch.add(
          leaf,
          m.equipmentFoliage,
          x + Math.sin(j * 2.1) * 0.1,
          y + 0.75,
          z + Math.cos(j * 2.1) * 0.08
        )
        batch.add(
          new SphereGeometry(0.075, 6, 4),
          j % 2 ? m.equipmentPaper : m.equipmentAccent,
          x + Math.sin(j * 2.1) * 0.1,
          y + 0.97 + (i % 3) * 0.08,
          z + Math.cos(j * 2.1) * 0.08
        )
      }
    }
    for (const x of [-w * 0.3, 0, w * 0.3]) {
      batch.add(
        new CylinderGeometry(0.16, 0.12, 0.2, 8),
        m.equipmentBrown,
        x,
        2.35,
        -0.42
      )
      batch.add(
        new CylinderGeometry(0.012, 0.012, 0.35, 5),
        m.equipmentBrown,
        x,
        2.62,
        -0.42
      )
      batch.add(
        new SphereGeometry(0.29, 7, 4),
        m.equipmentFoliage,
        x,
        2.3,
        -0.42
      )
    }
  }
  batch.finish(face, 'Equipamento autoral · batch por material')
  root.updateMatrixWorld(true)
  return root
}
