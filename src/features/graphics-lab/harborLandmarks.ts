import { Group, Shape, ShapeGeometry, TorusGeometry } from 'three'
import type { Point } from './geography'
import type { WorldMaterials } from './regionResources'
import { UrbanBatch, archedOpening, bakeUrbanGroup } from './urbanGeometry'

function facadeRing(input: Point[]) {
  const ring = input.slice(0, -1)
  for (let i = ring.length - 1; i >= 0; i--) {
    const a = ring[(i + ring.length - 1) % ring.length],
      b = ring[i],
      c = ring[(i + 1) % ring.length]
    const ab = { x: b.x - a.x, z: b.z - a.z },
      bc = { x: c.x - b.x, z: c.z - b.z }
    if (
      Math.abs(ab.x * bc.z - ab.z * bc.x) <
        0.02 * Math.hypot(ab.x, ab.z) * Math.hypot(bc.x, bc.z) &&
      ab.x * bc.x + ab.z * bc.z > 0
    )
      ring.splice(i, 1)
  }
  return [...ring, ring[0]]
}

export const HARBOR_IDS = {
  customs: 'way/156314044',
  market: 'relation/2995576'
} as const

/** Original procedural interpretation of public visual references. The original
 * OSM rings, including Mercado's courtyard, remain the walls and collider.
 * Repeated arched bays, pale trim and terracotta roofs suggest the landmarks;
 * bay counts/heights/ornaments are artistic, not a measured restoration model.
 */
export function decorateHarborLandmark(
  rings: Point[][],
  center: Point,
  height: number,
  id: string,
  m: WorldMaterials
) {
  const root = new Group()
  const market = id === HARBOR_IDS.market
  for (const [ringIndex, original] of rings.entries()) {
    const ring = facadeRing(original)
    const signedArea = ring
      .slice(1)
      .reduce((sum, b, i) => sum + ring[i].x * b.z - b.x * ring[i].z, 0)
    for (let i = 1; i < ring.length; i++) {
      const a = ring[i - 1],
        b = ring[i],
        dx = b.x - a.x,
        dz = b.z - a.z,
        length = Math.hypot(dx, dz)
      if (length < 4) continue
      const facade = new Group()
      facade.position.set(
        (a.x + b.x) / 2 - center.x,
        0,
        (a.z + b.z) / 2 - center.z
      )
      facade.rotation.y =
        Math.atan2(-dz, dx) +
        (signedArea > 0 ? Math.PI : 0) +
        (ringIndex ? Math.PI : 0)
      const detail = new UrbanBatch(),
        bays = Math.max(1, Math.floor(length / (market ? 4.1 : 4.8))),
        width = length / bays
      for (let bay = 0; bay < bays; bay++) {
        const x = -length / 2 + (bay + 0.5) * width
        detail.box(
          m.trim,
          x,
          height * 0.52,
          0,
          width * 0.08,
          height * 0.9,
          0.3
        )
        for (const level of [0]) {
          const y = level * height * 0.46 + 0.1
          archedOpening(
            detail,
            x,
            y,
            0.15,
            Math.min(width * 0.65, 2.25),
            3,
            m.trim,
            m.door
          )
          if (!market && bay < bays - 1) {
            detail.add(
              new TorusGeometry(0.38, 0.09, 5, 16),
              m.trim,
              x + width / 2,
              3.4,
              0.16
            )
            detail.box(m.glass, x + width / 2, 3.4, 0.06, 0.6, 0.6, 0.1)
          }
        }
      }
      detail.box(m.trim, 0, 0.35, 0, length, 0.45, 0.3)
      detail.box(m.trim, 0, height - 0.25, 0, length, 0.35, 0.5)
      detail.box(m.trim, 0, height * 0.55, 0, length, 0.18, 0.35)
      detail.finish(facade, 'Arcadas e cornijas · interpretação procedural')
      root.add(facade)
    }
  }
  // Small roofline pediment in the real footprint's longest facade orientation.
  const ring = facadeRing(rings[0]),
    edges = ring
      .slice(1)
      .map((b, i) => ({
        a: ring[i],
        b,
        length: Math.hypot(b.x - ring[i].x, b.z - ring[i].z)
      }))
      .sort((a, b) => b.length - a.length)
  const edge = market
    ? edges
        .filter((e) => e.length < edges[0].length * 0.85)
        .sort((a, b) => b.a.x + b.b.x - (a.a.x + a.b.x))[0]
    : edges
        .filter((e) => e.length > edges[0].length * 0.85)
        .sort((a, b) => b.a.z + b.b.z - (a.a.z + a.b.z))[0]
  if (edge) {
    const pediment = new Group()
    pediment.position.set(
      (edge.a.x + edge.b.x) / 2 - center.x,
      height,
      (edge.a.z + edge.b.z) / 2 - center.z
    )
    const outerArea = ring
      .slice(1)
      .reduce((sum, b, i) => sum + ring[i].x * b.z - b.x * ring[i].z, 0)
    pediment.rotation.y =
      (outerArea > 0 ? Math.PI : 0) +
      Math.atan2(-(edge.b.z - edge.a.z), edge.b.x - edge.a.x)
    const crown = new UrbanBatch()
    const width = market
      ? Math.min(20, edge.length * 0.8)
      : Math.min(18, edge.length * 0.42)
    // Upper central pavilion / paired market gate towers, kept inside the
    // footprint. Counts, heights and roof forms are original approximations.
    crown.box(m.church, 0, 1.8, -3, width, 3.6, 6)
    crown.box(m.trim, 0, 3.65, -3, width + 0.35, 0.25, 6.3)
    for (let i = 0; i < 5; i++)
      archedOpening(
        crown,
        -width / 2 + ((i + 0.5) * width) / 5,
        0.2,
        0.18,
        Math.min(1.7, width / 7),
        2.8,
        m.trim,
        m.glass
      )
    if (market)
      for (const side of [-1, 1]) {
        crown.box(
          m.church,
          side * (width / 2 + 1.2),
          1.8,
          -3,
          3.8,
          3.6,
          5.8
        )
        crown.box(m.trim, side * (width / 2 + 1.2), 3.6, -3, 4.2, 0.4, 6.2)
        crown.box(m.metal, side * (width / 2 + 1.2), 4.4, -3, 4.4, 0.3, 6.4)
      }
    else {
      const triangle = new Shape()
      triangle.moveTo(-width / 2, 3.8)
      triangle.lineTo(width / 2, 3.8)
      triangle.lineTo(0, 6)
      triangle.closePath()
      crown.add(new ShapeGeometry(triangle), m.church, 0, 0, 0.2)
      crown.box(m.trim, 0, 0.12, 0.4, width, 0.2, 0.65)
      for (let i = 0; i < 16; i++)
        crown.box(
          m.metal,
          -width / 2 + ((i + 0.5) * width) / 16,
          0.6,
          0.5,
          0.045,
          1.1,
          0.05
        )
      crown.box(m.metal, 0, 1.2, 0.5, width, 0.07, 0.1)
    }
    crown.finish(pediment, 'Frontão estimado')
    root.add(pediment)
  }
  root.userData.accuracy =
    'Footprint/posição OSM; arcadas, cornijas e frontão procedurais originais, dimensões estimadas. Sem interiores.'
  return bakeUrbanGroup(root)
}
