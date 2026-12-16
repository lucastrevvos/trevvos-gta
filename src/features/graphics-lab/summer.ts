import {
  BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  Shape,
  Vector3
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { equipmentFrame } from './equipment'
import type { Point } from './geography'
import type { createMaterials } from './materials'
import { UrbanBatch } from './urbanGeometry'

type Palette = ReturnType<typeof createMaterials>
// Same OSM frame, access datum and collision envelope as #51; visual-only study.
export function createSummerNewsstand(
  ring: Point[],
  ground: (x: number, z: number) => number,
  m: Palette
) {
  const f = equipmentFrame(ring, 1),
    root = new Group(),
    face = new Group(),
    batch = new UrbanBatch()
  const cx =
      (Math.min(...ring.map((p) => p.x)) +
        Math.max(...ring.map((p) => p.x))) /
      2,
    cz =
      (Math.min(...ring.map((p) => p.z)) +
        Math.max(...ring.map((p) => p.z))) /
      2,
    base = ground(f.front.x, f.front.z) + 0.18,
    w = f.width - 0.16,
    d = f.depth - 0.12,
    front = -Math.min(1.1, d * 0.24)
  root.name = 'way/673893585'
  root.position.set(cx, base, cz)
  root.userData = {
    entityId: root.name,
    detail: 'summer-equipment',
    equipment: 'newsstand',
    heightSource: '3,2 m: estimativa visual',
    accuracy: 'UFSC 2026; interpretação artística',
    settlement: 'datum do acesso; saias locais, DEM preservado'
  }
  face.position.set(f.front.x - cx, 0, f.front.z - cz)
  face.rotation.y = f.yaw
  root.add(face)
  const [metal, canopy, paper, terra, blue, , , , , dark] = m.summer
  const floor = (x: number, z: number) =>
    ground(
      f.front.x + x * f.u.x + z * f.out.x,
      f.front.z + x * f.u.z + z * f.out.z
    ) +
    0.12 -
    base
  const box = (
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    mat = metal,
    r = 0.035
  ) =>
    batch.add(
      new RoundedBoxGeometry(
        sx,
        sy,
        sz,
        1,
        Math.min(r, sx / 3, sy / 3, sz / 3)
      ),
      mat,
      x,
      y,
      z
    )
  const wall = (a: number[], b: number[]) => {
    const pts = [
      [a[0], floor(a[0], a[1]) - 0.05, a[1]],
      [b[0], floor(b[0], b[1]) - 0.05, b[1]],
      [b[0], 2.62, b[1]],
      [a[0], 2.62, a[1]]
    ]
    const g = new BufferGeometry().setAttribute(
      'position',
      new Float32BufferAttribute(
        [0, 1, 2, 0, 2, 3].flatMap((i) => pts[i]),
        3
      )
    )
    g.setAttribute(
      'uv',
      new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2)
    )
    g.computeVertexNormals()
    batch.add(g, metal)
  }
  wall([-w / 2, -d], [w / 2, -d])
  wall([-w / 2, front], [-w / 2, -d])
  wall([w / 2, -d], [w / 2, front])
  box(0, 1.38, front - 0.32, w - 0.12, 2.52, 0.12, dark)
  // Recess, stacked periodicals and a quiet counter, no brands or copied covers.
  for (const x of [-w / 2, w / 2, -w * 0.255, w * 0.255]) {
    const y = floor(x, front)
    box(x, (y + 2.75) / 2, front, 0.115, 2.75 - y, 0.14)
  }
  for (const sign of [-1, 1]) {
    const x = sign * w * 0.375
    box(x, 1.36, front + 0.01, w * 0.22, 2.34, 0.12)
    box(x, 1.43, front + 0.09, w * 0.195, 2.04, 0.05, dark)
    if (sign > 0) {
      // Observed asymmetric red panel; original abstract graphics, no branding.
      box(x, 1.43, front + 0.15, w * 0.185, 1.97, 0.035, terra)
      for (const [y, width] of [
        [2.14, 0.12],
        [2.02, 0.09],
        [0.91, 0.13],
        [0.8, 0.1]
      ])
        box(x, y, front + 0.175, w * width, 0.032, 0.009, paper, 0.003)
      box(x, 1.48, front + 0.176, w * 0.1, 0.28, 0.009, canopy, 0.003)
      continue
    }
    for (let row = 0; row < 5; row++)
      for (let col = 0; col < 3; col++) {
        const px = x + (col - 1) * w * 0.057,
          py = 0.66 + row * 0.35,
          color = [paper, blue, terra, canopy][
            (row * 3 + col + (sign + 1)) % 4
          ]
        box(px, py, front + 0.15, w * 0.048, 0.29, 0.035, color, 0.012)
        box(
          px,
          py + 0.055,
          front + 0.173,
          w * 0.035,
          0.045,
          0.008,
          paper,
          0.002
        )
        box(
          px,
          py - 0.07,
          front + 0.173,
          w * 0.032,
          0.012,
          0.008,
          dark,
          0.002
        )
      }
  }
  const cornerX = w / 2 - 0.12
  batch.add(
    new CylinderGeometry(0.145, 0.145, 2.56, 12),
    metal,
    cornerX,
    1.4,
    front - 0.13
  )
  for (let i = 0; i < 11; i++)
    box(
      cornerX,
      0.56 + i * 0.18,
      front + 0.016,
      0.17,
      0.065,
      0.018,
      dark,
      0.018
    )
  box(0, 0.78, front - 0.06, w * 0.47, 0.55, 0.22, canopy)
  box(0, 1.085, front + 0.03, w * 0.49, 0.09, 0.48, paper)
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * w * 0.058
    box(
      x,
      1.26,
      front - 0.11,
      w * 0.049,
      0.24,
      0.045,
      [terra, paper, blue][i % 3]
    )
    box(x, 1.315, front - 0.08, w * 0.03, 0.018, 0.012, paper)
  }
  for (const y of [2.24, 2.37, 2.5, 2.63])
    box(0, y, front + 0.025, w * 0.49, 0.035, 0.07)
  // Barrel canopy: a continuous thick curved sheet, with rolled silver fascia.
  const curve = (z: number) =>
    2.89 + 0.3 * Math.sin((Math.PI * (z + d)) / d)
  const strip = (x: number, width: number, mat = canopy, extra = 0) => {
    const shape = new Shape()
    for (let i = 0; i <= 24; i++) {
      const z = -d + (i * d) / 24
      if (!i) shape.moveTo(-z, curve(z) + extra)
      else shape.lineTo(-z, curve(z) + extra)
    }
    for (let i = 24; i >= 0; i--) {
      const z = -d + (i * d) / 24
      shape.lineTo(-z, curve(z) + extra - 0.055)
    }
    shape.closePath()
    const g = new ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: width > 0.1,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      bevelSegments: 1,
      steps: 1
    })
    g.rotateY(Math.PI / 2)
    batch.add(g, mat, x - width / 2)
  }
  strip(0, w - 0.04)
  for (let i = 0; i < 8; i++)
    strip(-w / 2 + (i * w) / 7, 0.042, metal, 0.025)
  for (const z of [0, -d])
    box(0, curve(z) - 0.015, z, w + 0.08, 0.11, 0.13, metal)
  for (const x of [-w / 2, w / 2]) box(x, 1.4, -d, 0.12, 2.8, 0.12)
  // Lower silver skirt follows the existing surface rather than moving the DEM.
  for (let i = 0; i < 12; i++) {
    const x = -w / 2 + ((i + 0.5) * w) / 12,
      y = floor(x, front)
    box(x, y + 0.13, front + 0.01, w / 12 + 0.01, 0.26, 0.16)
  }
  batch.finish(face, 'Summer · banca autoral agrupada por material')
  root.updateMatrixWorld(true)
  return root
}

// Irregular shared silhouette with smooth original spherical normals. Keep
// deformation low-frequency so crowns read as organic volumes, not faceted balls.
export function createSummerCrown(detail = 1, phase = 0) {
  const g = new IcosahedronGeometry(1, detail)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const r = 1 + 0.12 * Math.sin(x * 5 + y * 3 + phase) +
      0.07 * Math.cos(z * 7 - y * 4 + phase)
    p.setXYZ(i, x * r, y * r, z * r)
  }
  return g
}

/** Existing mapped tree only. Crown/branch dimensions are artistic estimates;
 * trunk footprint remains 0.20 m. Nothing added at an unverified position. */
export function createSummerTree(
  id: string,
  point: Point,
  y: number,
  m: Palette
) {
  const root = new Group(),
    batch = new UrbanBatch(),
    seed = Number(id.split('/')[1]) % 997
  root.name = id
  root.position.set(point.x, y, point.z)
  root.userData = {
    entityId: id,
    detail: 'summer-tree',
    accuracy: 'âncora OSM; espécie e copa estimadas'
  }
  const branch = (a: Vector3, b: Vector3, r0: number, r1: number) => {
    const dir = b.clone().sub(a),
      g = new CylinderGeometry(r1, r0, dir.length(), 7, 1)
    g.applyQuaternion(
      root.quaternion
        .clone()
        .setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize())
    )
    const p = a.clone().add(b).multiplyScalar(0.5)
    batch.add(g, m.summer[8], p.x, p.y, p.z)
  }
  branch(new Vector3(0, 0, 0), new Vector3(0.08, 3.5, 0.04), 0.195, 0.1)
  for (let i = 0; i < 7; i++) {
    const angle = i * 2.399 + seed,
      radius = 1.2 + (i % 3) * 0.48 + 0.25 * Math.sin(seed + i),
      x = Math.cos(angle) * radius,
      z = Math.sin(angle) * radius,
      h = 4.8 + Math.sin(i * 1.6 + seed) * 0.85
    branch(
      new Vector3(0.06, 2.5 + (i % 2) * 0.5, 0.03),
      new Vector3(x, h, z),
      0.1,
      0.025
    )
    for (let j = 0; j < 5; j++) {
      const a = j * 2.4 + i,
        g = createSummerCrown(2, seed + i + j * 0.6)
      g.scale(1.05 + (j % 2) * 0.25, 0.68 + (i % 3) * 0.16, 1.1)
      g.rotateY(a)
      batch.add(
        g,
        m.summer[5 + ((i + j) % 3)],
        x + Math.cos(a) * 0.72,
        h + Math.sin(j * 1.7) * 0.48,
        z + Math.sin(a) * 0.78
      )
    }
  }
  batch.finish(root, 'Summer · copa em camadas / OSM')
  return root
}
