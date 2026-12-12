import {
  CatmullRomCurve3,
  CylinderGeometry,
  Group,
  SphereGeometry,
  TubeGeometry,
  Vector3
} from 'three'
import type { Point } from './geography'
import type { createMaterials } from './materials'
import { facadeFrame } from './landmarks'
import { bakeUrbanGroup, UrbanBatch } from './urbanGeometry'
type Materials = ReturnType<typeof createMaterials>

export function decorateStreetFacade(
  rings: Point[][],
  center: Point,
  height: number,
  levels: number,
  seed: number,
  m: Materials
) {
  const group = new Group()
  for (const ring of rings)
    for (let edge = 1; edge < ring.length; edge++) {
      const frame = facadeFrame(ring, edge - 1, edge)
      if (frame.width < 4) continue
      const face = new Group(),
        b = new UrbanBatch()
      face.position.set(frame.x - center.x, 0, frame.z - center.z)
      face.rotation.y = frame.yaw
      b.box(m.trim, 0, 0.25, 0.02, frame.width, 0.4, 0.16)
      b.box(m.trim, 0, height - 0.16, 0.07, frame.width, 0.28, 0.38)
      if (levels > 1)
        b.box(m.trim, 0, height / levels, 0.02, frame.width, 0.14, 0.2)
      const count = Math.floor(frame.width / 2.6)
      for (let i = 0; i < count; i++) {
        const x = -frame.width / 2 + ((i + 0.5) * frame.width) / count
        for (let floor = 0; floor < levels; floor++) {
          const y = ((floor + 0.6) * height) / levels
          b.box(m.trim, x, y - 0.87, 0.18, 1.4, 0.12, 0.36)
          if ((seed + i) % 3 !== 0)
            for (const side of [-1, 1]) {
              b.box(m.wood, x + side * 0.67, y, 0.12, 0.27, 1.5, 0.12)
              for (let slat = 0; slat < 4; slat++)
                b.box(
                  m.door,
                  x + side * 0.67,
                  y - 0.48 + slat * 0.32,
                  0.2,
                  0.23,
                  0.035,
                  0.05
                )
            }
        }
        if (i === seed % count) {
          b.box(m.trim, x, 1.45, 0.1, 1.45, 2.8, 0.18)
          b.box(m.door, x, 1.4, 0.23, 1.15, 2.6, 0.1)
          b.box(m.metal, x + 0.3, 1.2, 0.31, 0.07, 0.22, 0.05)
          if (seed % 2 === 0) b.box(m.roof, x, 2.95, 0.45, 2.3, 0.12, 0.9)
        }
      }
      // Corners/pilasters distinguish parcels without fabricating new footprints.
      if (seed % 3 === 0)
        for (const side of [-1, 1])
          b.box(
            m.trim,
            side * (frame.width / 2 - 0.14),
            height / 2,
            0.07,
            0.25,
            height,
            0.22
          )
      b.finish(face, 'Fachada de entorno · ritmo artístico')
      group.add(face)
    }
  return bakeUrbanGroup(group)
}

export function createUrbanBench(m: Materials) {
  const group = new Group(),
    b = new UrbanBatch()
  for (let i = 0; i < 5; i++) {
    b.box(m.wood, 0, 0.46, -0.23 + i * 0.11, 1.75, 0.06, 0.085)
    b.box(m.wood, 0, 0.64 + i * 0.09, 0.29, 1.75, 0.065, 0.055)
  }
  for (const side of [-1, 1]) {
    b.box(m.metal, side * 0.62, 0.23, 0, 0.08, 0.46, 0.42)
    const arm = new CatmullRomCurve3([
      new Vector3(side * 0.78, 0.4, -0.2),
      new Vector3(side * 0.78, 0.7, -0.15),
      new Vector3(side * 0.78, 0.72, 0.22),
      new Vector3(side * 0.78, 0.45, 0.28)
    ])
    b.add(new TubeGeometry(arm, 8, 0.025, 5, false), m.metal)
  }
  b.finish(group, 'Banco · ripas e ferro originais')
  return group
}
export function createUrbanLamp(m: Materials) {
  const group = new Group(),
    b = new UrbanBatch()
  b.add(new CylinderGeometry(0.07, 0.1, 3.9, 8), m.metal, 0, 2.2, 0)
  b.add(new CylinderGeometry(0.18, 0.26, 0.4, 8), m.metal, 0, 0.2, 0)
  for (const side of [-1, 0, 1]) {
    const x = side * 0.42,
      y = side === 0 ? 4.5 : 4.15
    b.add(new SphereGeometry(0.19, 8, 6), m.trim, x, y, 0)
    b.add(new CylinderGeometry(0.12, 0.2, 0.12, 8), m.metal, x, y - 0.2, 0)
    b.box(m.metal, x / 2, 3.85, 0, Math.abs(x) + 0.1, 0.055, 0.06)
  }
  b.finish(group, 'Poste · composição artística')
  return group
}
