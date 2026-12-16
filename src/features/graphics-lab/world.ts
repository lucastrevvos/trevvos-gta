import {
  clipCoastalGeometry,
  coastalColliders,
  cutAccessCrossings,
  onLand
} from './coast'
import {
  BoxGeometry,
  Color,
  BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  LineDashedMaterial,
  LineLoop,
  Mesh,
  Object3D,
  Path,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  Vector2,
  Vector3
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {
  buildingHeight,
  localPoints,
  type Bounds,
  type GeoEntity,
  type LabData,
  type Point
} from './geography'
import { createMaterials } from './materials'
import { createEquipmentModel } from './equipment'
import { createSummerNewsstand, createSummerTree } from './summer'
import { summerLeafCluster } from './summerNature'
import { inferPlazaBeds, plazaRings as getPlazaRings, summerGroundcover, SUMMER_GARDEN_OFFSET } from './plazaLandscape'
import { regionResources, type WorldMaterials } from './regionResources'
import { decorateHarborLandmark, HARBOR_IDS } from './harborLandmarks'
import {
  blocked,
  colliderBounds,
  insideRing,
  type Collider
} from './physics'
import { StaticSpatialIndex } from './spatialIndex'
import {
  WorldLod,
  partitionInstances,
  partitionPavement
} from './worldRendering'
import { playableBounds } from './player'
import {
  createFigueira,
  decorateCathedral,
  decoratePalace,
  LANDMARK_IDS
} from './landmarks'
import {
  createUrbanBench,
  createUrbanLamp,
  decorateStreetFacade
} from './urbanDetails'

export interface WorldPlace {
  id: string
  name: string
  point: Point
  kind: string
}
export function polygonBounds(ring: Point[]): Bounds {
  return {
    minX: Math.min(...ring.map((p) => p.x)),
    maxX: Math.max(...ring.map((p) => p.x)),
    minZ: Math.min(...ring.map((p) => p.z)),
    maxZ: Math.max(...ring.map((p) => p.z))
  }
}
export function roadWidth(entity: GeoEntity) {
  const width = Number.parseFloat(entity.tags.width ?? '')
  if (Number.isFinite(width) && width >= 0.5 && width < 40) return width
  return (
    (
      {
        primary: 10,
        secondary: 9,
        tertiary: 8,
        residential: 6,
        service: 4,
        pedestrian: 5,
        footway: 2,
        path: 1.8,
        cycleway: 2.5,
        steps: 2
      } as Record<string, number>
    )[entity.tags.highway] ?? 5
  )
}
function shapeFromRings(rings: Point[][], center: Point = { x: 0, z: 0 }) {
  const shape = new Shape(
    rings[0].map((p) => new Vector2(p.x - center.x, -(p.z - center.z)))
  )
  for (const ring of rings.slice(1))
    shape.holes.push(
      new Path(
        ring.map((p) => new Vector2(p.x - center.x, -(p.z - center.z)))
      )
    )
  return shape
}
function geometry(vertices: number[], bounds?: Bounds) {
  if (bounds) {
    const clipped: number[] = []
    for (let i = 0; i < vertices.length; i += 9) {
      let polygon = [0, 3, 6].map((k) => ({
        x: vertices[i + k],
        y: vertices[i + k + 1],
        z: vertices[i + k + 2]
      }))
      for (const [axis, value, sign] of [
        ['x', bounds.minX, 1],
        ['x', bounds.maxX, -1],
        ['z', bounds.minZ, 1],
        ['z', bounds.maxZ, -1]
      ] as const) {
        const next: typeof polygon = []
        for (let j = 0; j < polygon.length; j++) {
          const a = polygon[j],
            b = polygon[(j + 1) % polygon.length],
            da = (a[axis] - value) * sign,
            db = (b[axis] - value) * sign
          if (da >= 0) next.push(a)
          if (da >= 0 !== db >= 0) {
            const t = da / (da - db)
            next.push({
              x: a.x + (b.x - a.x) * t,
              y: a.y + (b.y - a.y) * t,
              z: a.z + (b.z - a.z) * t
            })
          }
        }
        polygon = next
      }
      for (let j = 1; j < polygon.length - 1; j++)
        for (const p of [polygon[0], polygon[j], polygon[j + 1]])
          clipped.push(p.x, p.y, p.z)
    }
    vertices = clipped
  }
  const result = new BufferGeometry()
  result.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  const uv: number[] = []
  for (let i = 0; i < vertices.length; i += 3)
    uv.push(vertices[i] / 1.8, vertices[i + 2] / 1.8)
  result.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  result.computeVertexNormals()
  return result
}
function clipSegment(a: Point, b: Point, bounds: Bounds) {
  const dx = b.x - a.x,
    dz = b.z - a.z
  let low = 0,
    high = 1
  const p = [-dx, dx, -dz, dz],
    q = [
      a.x - bounds.minX,
      bounds.maxX - a.x,
      a.z - bounds.minZ,
      bounds.maxZ - a.z
    ]
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) return null
      continue
    }
    const t = q[i] / p[i]
    if (p[i] < 0) low = Math.max(low, t)
    else high = Math.min(high, t)
    if (low > high) return null
  }
  return [
    { x: a.x + low * dx, z: a.z + low * dz },
    { x: a.x + high * dx, z: a.z + high * dz }
  ]
}

interface WorldOptions {
  summer?: boolean
  ownedIds?: ReadonlySet<string>
  palette?: WorldMaterials
  regional?: boolean
}
export function createWorld(
  data: LabData,
  optimized = true,
  options: WorldOptions = {}
) {
  const work = buildWorld(data, optimized, options)
  let result = work.next()
  while (!result.done) result = work.next()
  return result.value
}
export async function createWorldAsync(
  data: LabData,
  optimized: boolean,
  options: WorldOptions,
  signal: AbortSignal
) {
  const work = buildWorld(data, optimized, options)
  try {
    let result = work.next()
    while (!result.done) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
      signal.throwIfAborted()
      result = work.next()
    }
    return result.value
  } catch (error) {
    try {
      work.throw(error)
    } catch {
      /* generator finally owns partial resources */
    }
    throw error
  }
}
function* buildWorld(
  data: LabData,
  optimized: boolean,
  options: WorldOptions
): Generator<void, LabWorldValue, void> {
  const root = new Group(),
    materials = options.palette ?? createMaterials(options.summer)
  const lamps: { x: number; y: number; z: number }[] = []
  const lod = new WorldLod()
  const colliders: Collider[] = [],
    obstacles: Mesh[] = [],
    entityRoots = new Map<string, Group>(),
    landmarkRoots = new Map<string, Group>(),
    places: WorldPlace[] = []
  const surfaces: { a: Point; b: Point; width: number; offset: number }[] =
    []
  const areas: { rings: Point[][]; offset: number }[] = []
  const paving: BufferGeometry[] = [],
    asphalt: BufferGeometry[] = [],
    curbs: BufferGeometry[] = [],
    grass: BufferGeometry[] = [],
    summerBeds: BufferGeometry[] = []
  const windows: { point: Vector3; yaw: number; entityId: string }[] = [],
    trunks: Object3D[] = [],
    crowns: Object3D[] = []
  const bounds = data.bounds,
    playable = playableBounds(bounds)
  const square = options.summer ? getPlazaRings(data) : []
  let artisticFurniture = 0
  let summerTrees = 0
  let completed = false
  try {
    const owns = (id: string, point: Point) =>
      options.ownedIds ? options.ownedIds.has(id) : inBounds(point)
    function inBounds(p: Point) {
      return (
        p.x >= bounds.minX &&
        (options.regional
          ? p.x < bounds.maxX - 1e-7
          : p.x <= bounds.maxX) &&
        p.z >= bounds.minZ &&
        (options.regional ? p.z < bounds.maxZ - 1e-7 : p.z <= bounds.maxZ)
      )
    }
    function addBox(
      parent: Group,
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      material = materials.trim
    ) {
      const mesh = new Mesh(new BoxGeometry(sx, sy, sz), material)
      mesh.position.set(x, y, z)
      mesh.castShadow = mesh.receiveShadow = true
      parent.add(mesh)
      return mesh
    }
    function drape(rings: Point[][], offset: number) {
      const flat = new ShapeGeometry(shapeFromRings(rings)).toNonIndexed()
      const positions = flat.attributes.position
      const vertices: number[] = []
      function triangle(a: Point, b: Point, c: Point, depth = 0) {
        if (
          depth < 6 &&
          Math.max(
            Math.hypot(a.x - b.x, a.z - b.z),
            Math.hypot(a.x - c.x, a.z - c.z),
            Math.hypot(b.x - c.x, b.z - c.z)
          ) > 8
        ) {
          const ab = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 },
            ac = { x: (a.x + c.x) / 2, z: (a.z + c.z) / 2 },
            bc = { x: (b.x + c.x) / 2, z: (b.z + c.z) / 2 }
          triangle(a, ab, ac, depth + 1)
          triangle(ab, b, bc, depth + 1)
          triangle(ac, bc, c, depth + 1)
          triangle(ab, bc, ac, depth + 1)
        } else
          for (const p of [a, b, c])
            vertices.push(p.x, data.ground(p.x, p.z) + offset, p.z)
      }
      for (let i = 0; i < positions.count; i += 3) {
        let polygon: Point[] = [0, 1, 2].map((k) => ({
          x: positions.getX(i + k),
          z: -positions.getY(i + k)
        }))
        if (options.regional) polygon = clipPolygon(polygon, bounds)
        for (let k = 1; k < polygon.length - 1; k++)
          triangle(polygon[0], polygon[k], polygon[k + 1])
      }
      flat.dispose()
      return clipCoastalGeometry(
        geometry(vertices, options.regional ? bounds : undefined),
        data.coast
      )
    }
    function ribbon(
      a: Point,
      b: Point,
      half: number,
      offset: number,
      lateral = 0
    ) {
      const distance = Math.hypot(b.x - a.x, b.z - a.z),
        count = Math.max(1, Math.ceil(distance / 4))
      const nx = -(b.z - a.z) / (distance || 1),
        nz = (b.x - a.x) / (distance || 1)
      const vertices: number[] = []
      for (let i = 0; i < count; i++) {
        const points = [i / count, (i + 1) / count].flatMap((t) =>
          [-half, half].map((side) => ({
            x: a.x + (b.x - a.x) * t + nx * (side + lateral),
            z: a.z + (b.z - a.z) * t + nz * (side + lateral)
          }))
        )
        for (const k of [0, 1, 2, 1, 3, 2])
          vertices.push(
            points[k].x,
            data.ground(points[k].x, points[k].z) + offset,
            points[k].z
          )
      }
      return clipCoastalGeometry(
        geometry(vertices, options.regional ? bounds : undefined),
        data.coast
      )
    }
    function kerb(a: Point, b: Point, lateral: number, low: number) {
      const length = Math.hypot(b.x - a.x, b.z - a.z),
        steps = Math.ceil(length / 4)
      const nx = -(b.z - a.z) / length,
        nz = (b.x - a.x) / length,
        vertices: number[] = []
      for (let i = 0; i < steps; i++) {
        const points = [i / steps, (i + 1) / steps].flatMap((t) =>
          [low, 0.18].map((y) => {
            const x = a.x + (b.x - a.x) * t + nx * lateral,
              z = a.z + (b.z - a.z) * t + nz * lateral
            return [x, data.ground(x, z) + y, z]
          })
        )
        // Both sides have outward normals, without DoubleSide on every pavement.
        for (const index of lateral > 0
          ? [0, 2, 1, 1, 2, 3]
          : [0, 1, 2, 1, 3, 2])
          vertices.push(...points[index])
      }
      return clipCoastalGeometry(
        geometry(vertices, options.regional ? bounds : undefined),
        data.coast
      )
    }
    const terrain = new PlaneGeometry(
      bounds.maxX - bounds.minX,
      bounds.maxZ - bounds.minZ,
      64,
      64
    )
    terrain.rotateX(-Math.PI / 2)
    terrain.translate(
      (bounds.maxX + bounds.minX) / 2,
      0,
      (bounds.maxZ + bounds.minZ) / 2
    )
    const position = terrain.attributes.position
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        z = position.getZ(i)
      position.setY(i, data.ground(x, z))
      terrain.attributes.uv.setXY(i, x / 4, z / 4)
    }
    terrain.computeVertexNormals()
    const ground = new Mesh(
      clipCoastalGeometry(terrain, data.coast),
      materials.ground
    )
    ground.receiveShadow = true
    root.add(ground)

    // Close the visible cut at actual water boundaries, without changing any
    // terrain heights. Vertical section/material are procedural estimates.
    if (data.coast) {
      const vertices: number[] = []
      for (const polygon of data.coast.land)
        for (const ring of polygon)
          for (let i = 1; i < ring.length; i++) {
            const a = ring[i - 1],
              b = ring[i],
              len = Math.hypot(b[0] - a[0], b[1] - a[1])
            if (
              !len ||
              (a[0] === b[0] &&
                (a[0] === bounds.minX || a[0] === bounds.maxX)) ||
              (a[1] === b[1] &&
                (a[1] === bounds.minZ || a[1] === bounds.maxZ))
            )
              continue
            const p = {
                x: (a[0] + b[0]) / 2 + ((b[1] - a[1]) / len) * 0.01,
                z: (a[1] + b[1]) / 2 - ((b[0] - a[0]) / len) * 0.01
              },
              index = data.coast.water.findIndex(
                (poly) =>
                  insideRing(
                    p,
                    poly[0].map((v) => ({ x: v[0], z: v[1] }))
                  ) &&
                  !poly.slice(1).some((r) =>
                    insideRing(
                      p,
                      r.map((v) => ({ x: v[0], z: v[1] }))
                    )
                  )
              )
            if (index < 0) continue
            const level =
                (data.coast.waterLevels?.[index] ?? 0) -
                data.elevation.originAltitude,
              av = [a[0], data.ground(a[0], a[1]) + 0.18, a[1]],
              bv = [b[0], data.ground(b[0], b[1]) + 0.18, b[1]],
              al = [a[0], level, a[1]],
              bl = [b[0], level, b[1]]
            vertices.push(...av, ...bv, ...al, ...bv, ...bl, ...al)
          }
      if (vertices.length) {
        const wall = new Mesh(geometry(vertices), materials.curb)
        wall.name = 'Seção costeira estimada'
        root.add(wall)
      }
    }

    let processed = 0
    for (const entity of data.geography.features) {
      if (++processed % 8 === 0) yield
      const { tags, geometry: geo } = entity
      if (
        geo.type === 'LineString' &&
        tags.highway &&
        ![
          'construction',
          'proposed',
          'motorway_link',
          'motorway',
          'trunk'
        ].includes(tags.highway)
      ) {
        const points = localPoints(data, geo.coordinates),
          width = roadWidth(entity)
        const foot = [
          'path',
          'footway',
          'pedestrian',
          'steps',
          'cycleway'
        ].includes(tags.highway)
        for (let i = 1; i < points.length; i++) {
          const clipped = options.regional
            ? [points[i - 1], points[i]]
            : clipSegment(points[i - 1], points[i], bounds)
          if (!clipped) continue
          if (
            options.regional &&
            !clipSegment(points[i - 1], points[i], {
              minX: bounds.minX - width / 2 - 1.5,
              maxX: bounds.maxX + width / 2 + 1.5,
              minZ: bounds.minZ - width / 2 - 1.5,
              maxZ: bounds.maxZ + width / 2 + 1.5
            })
          )
            continue
          const [a, b] = clipped
          if (Math.hypot(b.x - a.x, b.z - a.z) < 0.0001) continue
          ;(foot ? paving : asphalt).push(
            ribbon(a, b, width / 2, foot ? 0.09 : 0.06)
          )
          surfaces.push({ a, b, width, offset: foot ? 0.09 : 0.06 })
          if (!foot)
            for (const side of [-1, 1]) {
              curbs.push(ribbon(a, b, 0.7, 0.18, side * (width / 2 + 0.7)))
              curbs.push(
                kerb(a, b, (side * width) / 2, 0.06),
                kerb(a, b, side * (width / 2 + 1.4), 0)
              )
              surfaces.push({
                a: {
                  x:
                    a.x +
                    ((b.z - a.z) / Math.hypot(b.x - a.x, b.z - a.z)) *
                      side *
                      (width / 2 + 0.7),
                  z:
                    a.z -
                    ((b.x - a.x) / Math.hypot(b.x - a.x, b.z - a.z)) *
                      side *
                      (width / 2 + 0.7)
                },
                b: {
                  x:
                    b.x +
                    ((b.z - a.z) / Math.hypot(b.x - a.x, b.z - a.z)) *
                      side *
                      (width / 2 + 0.7),
                  z:
                    b.z -
                    ((b.x - a.x) / Math.hypot(b.x - a.x, b.z - a.z)) *
                      side *
                      (width / 2 + 0.7)
                },
                width: 1.4,
                offset: 0.18
              })
            }
        }
      }
      if (geo.type === 'Polygon') {
        const rings = geo.coordinates.map((ring) =>
            localPoints(data, ring)
          ),
          box = polygonBounds(rings[0])
        const center = {
          x: (box.minX + box.maxX) / 2,
          z: (box.minZ + box.maxZ) / 2
        }
        if (!options.regional && !inBounds(center)) continue
        if (
          (tags.building && tags.building !== 'no') ||
          (tags['building:part'] && tags['building:part'] !== 'no')
        ) {
          colliders.push({
            id: entity.id,
            type: 'polygon',
            rings,
            bounds: box
          })
          if (!owns(entity.id, center)) continue
          const equipment =
            options.summer && entity.id === 'way/673893585'
              ? createSummerNewsstand(rings[0], data.ground, materials)
              : createEquipmentModel(
                  entity.id,
                  rings[0],
                  data.ground,
                  materials
                )
          if (equipment) {
            equipment.userData.geo = data.coordinates.toGeo({
              x: center.x,
              y: equipment.position.y,
              z: center.z
            })
            root.add(equipment)
            entityRoots.set(entity.id, equipment)
            equipment.traverse((object) => {
              if (object instanceof Mesh) obstacles.push(object)
            })
            places.push({
              id: entity.id,
              name: tags.name,
              point: center,
              kind: 'exterior referenciado; medidas estimadas'
            })
            continue
          }
          const height = buildingHeight(tags),
            base =
              Math.min(...rings[0].map((p) => data.ground(p.x, p.z))) - 0.2
          const cathedral = entity.id === LANDMARK_IDS.cathedral,
            palace = entity.id === LANDMARK_IDS.palace
          const wallHeight = cathedral
            ? 12
            : !tags.height &&
                !tags['building:levels'] &&
                entity.id === HARBOR_IDS.market
              ? 6
              : !tags.height &&
                  !tags['building:levels'] &&
                  entity.id === HARBOR_IDS.customs
                ? 4.8
                : palace
                  ? height.meters * 0.86
                  : height.meters
          const anchor = new Group()
          anchor.name = entity.id
          anchor.position.set(center.x, base, center.z)
          anchor.userData = {
            entityId: entity.id,
            geo: data.coordinates.toGeo({
              x: center.x,
              y: base,
              z: center.z
            }),
            heightSource: height.source,
            detail: 'procedural artistic facade/roof'
          }
          const shape = shapeFromRings(rings, center)
          const walls = new ExtrudeGeometry(shape, {
            depth: wallHeight,
            bevelEnabled: false
          })
          walls.rotateX(-Math.PI / 2)
          const palette =
            tags['building:colour'] === 'pink'
              ? 5
              : Number(entity.id.split('/')[1]) % materials.wall.length
          const wall = new Mesh(
            walls,
            entity.id === HARBOR_IDS.market ||
              entity.id === HARBOR_IDS.customs
              ? materials.church
              : cathedral
                ? materials.church
                : palace
                  ? materials.rose
                  : materials.wall[palette]
          )
          wall.castShadow = wall.receiveShadow = true
          anchor.add(wall)
          obstacles.push(wall)
          const roof = new ExtrudeGeometry(shape, {
            depth: 0.25,
            bevelEnabled: true,
            bevelSize: 0.18,
            bevelThickness: 0.2,
            bevelSegments: 1
          })
          roof.rotateX(-Math.PI / 2)
          const cap = new Mesh(roof, materials.roof)
          cap.position.y = wallHeight
          cap.castShadow = true
          anchor.add(cap)
          root.add(anchor)
          entityRoots.set(entity.id, anchor)
          const taggedLevels = Number.parseFloat(
            tags['building:levels'] ?? ''
          )
          const floors = Math.max(
            1,
            Math.min(
              16,
              Number.isFinite(taggedLevels) && taggedLevels > 0
                ? Math.round(taggedLevels)
                : Math.round(height.meters / 3)
            )
          )
          anchor.userData.levels = floors
          const harbor =
            entity.id === HARBOR_IDS.market ||
            entity.id === HARBOR_IDS.customs
          if (cathedral || palace || harbor) {
            const detail = cathedral
              ? decorateCathedral(rings[0], center, materials)
              : palace
                ? decoratePalace(rings[0], center, materials)
                : decorateHarborLandmark(
                    rings,
                    center,
                    wallHeight,
                    entity.id,
                    materials
                  )
            anchor.add(detail)
            anchor.userData.detail = detail.userData.accuracy
            if (cathedral)
              anchor.userData.heightSource =
                'nave 12 m / torres ~27 m: estimativa visual, sem levantamento'
            if (harbor && !tags.height && !tags['building:levels'])
              anchor.userData.heightSource = `Cornija ${wallHeight} m / pavilhões elevados: estimativa visual, sem levantamento`
            landmarkRoots.set(entity.id, anchor)
            // Keep camera occlusion consistent with the refined tower silhouettes.
            detail.traverse((object) => {
              if (object instanceof Mesh) obstacles.push(object)
            })
            places.push({
              id: entity.id,
              name: tags.name,
              point: center,
              kind: 'local OSM'
            })
            continue
          }
          if (Math.hypot(center.x, center.z) < 100 && height.meters <= 15) {
            const detail = decorateStreetFacade(
              rings,
              center,
              height.meters,
              floors,
              Number(entity.id.split('/')[1]),
              materials
            )
            anchor.add(detail)
            if (optimized) lod.add(detail, null, 0.35, 8, 100)
          }
          for (const ring of rings) {
            const sign =
              ring.reduce((v, a, i) => {
                const b = ring[(i + 1) % ring.length]
                return v + a.x * b.z - b.x * a.z
              }, 0) > 0
                ? 1
                : -1
            for (let i = 1; i < ring.length; i++) {
              const a = ring[i - 1],
                b = ring[i],
                dx = b.x - a.x,
                dz = b.z - a.z,
                length = Math.hypot(dx, dz)
              if (length < 2) continue
              const nx = (dz / length) * sign,
                nz = (-dx / length) * sign,
                count = Math.floor(length / 2.6)
              for (let column = 0; column < count; column++)
                for (let floor = 0; floor < floors; floor++) {
                  const t = (column + 0.5) / count
                  windows.push({
                    point: new Vector3(
                      a.x + dx * t + nx * 0.06,
                      base + ((floor + 0.6) * height.meters) / floors,
                      a.z + dz * t + nz * 0.06
                    ),
                    yaw: Math.atan2(nx, nz),
                    entityId: entity.id
                  })
                }
            }
          }
        } else if (
          tags.leisure === 'park' ||
          tags.landuse === 'grass' ||
          tags.natural === 'grassland' ||
          tags.highway === 'pedestrian'
        ) {
          const paved =
            tags.surface === 'sett' ||
            tags.surface === 'paved' ||
            tags.highway === 'pedestrian'
          ;(paved ? paving : grass).push(drape(rings, paved ? 0.045 : 0.1))
          areas.push({ rings, offset: paved ? 0.045 : 0.1 })
        } else if (
          tags.historic === 'memorial' ||
          tags.historic === 'monument'
        ) {
          if (!owns(entity.id, center)) {
            if (options.regional)
              colliders.push({
                id: entity.id,
                type: 'polygon',
                rings,
                bounds: box
              })
            continue
          }
          const anchor = new Group()
          anchor.position.set(
            center.x,
            data.ground(center.x, center.z),
            center.z
          )
          const column = new ExtrudeGeometry(
            shapeFromRings(rings, center),
            {
              depth: 0.4,
              bevelEnabled: false
            }
          )
          column.rotateX(-Math.PI / 2)
          const mesh = new Mesh(column, materials.monument)
          mesh.castShadow = true
          anchor.add(mesh)
          root.add(anchor)
          const obelisk = new Mesh(
            new CylinderGeometry(0.3, 0.65, 4, 4),
            materials.monument
          )
          obelisk.position.y = 2.4
          obelisk.castShadow = true
          anchor.add(obelisk)
          colliders.push({
            id: entity.id,
            type: 'polygon',
            rings,
            bounds: box
          })
          obstacles.push(mesh)
        }
        if (
          tags.name &&
          (tags.tourism ||
            tags.historic ||
            tags.shop ||
            tags.amenity ||
            tags.leisure)
        )
          places.push({
            id: entity.id,
            name: tags.name,
            point: center,
            kind: tags.shop ? 'comércio OSM' : 'local OSM'
          })
      }
      if (geo.type === 'Point') {
        const point = localPoints(data, [geo.coordinates])[0]
        if (!owns(entity.id, point)) {
          if (options.regional && tags.natural === 'tree')
            colliders.push({
              id: entity.id,
              type: 'circle',
              center: point,
              radius: entity.id === LANDMARK_IDS.figueira ? 3.65 : 0.2
            })
          if (options.regional && tags.amenity === 'bench')
            colliders.push({
              id: entity.id,
              type: 'polygon',
              rings: [
                [
                  { x: point.x - 0.9, z: point.z - 0.35 },
                  { x: point.x + 0.9, z: point.z - 0.35 },
                  { x: point.x + 0.9, z: point.z + 0.35 },
                  { x: point.x - 0.9, z: point.z + 0.35 }
                ]
              ]
            })
          if (
            options.regional &&
            ['memorial', 'monument'].includes(tags.historic)
          )
            colliders.push({
              id: entity.id,
              type: 'circle',
              center: point,
              radius: 0.6
            })
          continue
        }
        const y = data.ground(point.x, point.z)
        if (
          tags.name &&
          (tags.shop ||
            tags.amenity ||
            tags.tourism ||
            tags.historic ||
            tags.natural === 'tree')
        )
          places.push({
            id: entity.id,
            name: tags.name,
            point,
            kind: tags.shop
              ? 'comércio OSM'
              : tags.natural === 'tree'
                ? 'árvore OSM'
                : 'local OSM'
          })
        if (tags.natural === 'tree') {
          const fig = entity.id === 'node/5711754286',
            h = 5 + (Number(entity.id.split('/')[1]) % 5) * 0.3
          if (fig) {
            const leaves: Object3D[] = [],
              model = createFigueira(materials, leaves),
              figueira = model.root
            figueira.name = entity.id
            figueira.position.set(point.x, y, point.z)
            figueira.userData.geo = data.coordinates.toGeo({
              x: point.x,
              y,
              z: point.z
            })
            root.add(figueira)
            landmarkRoots.set(entity.id, figueira)
            for (const leaf of leaves) {
              leaf.userData.landmark = true
              leaf.position.add(new Vector3(point.x, y, point.z))
              crowns.push(leaf)
            }
            colliders.push({
              id: entity.id,
              type: 'circle',
              center: point,
              radius: 3.65
            })
            model.supports.forEach((support, index) =>
              colliders.push({
                id: `art/figueira/support/${index}`,
                type: 'circle',
                center: { x: point.x + support.x, z: point.z + support.z },
                radius: 0.075
              })
            )
            continue
          }
          if (options.summer && square.length && insideRing(point, square[0])) {
            summerTrees++
            const model = createSummerTree(entity.id, point, y, materials, crowns)
            model.userData.geo = data.coordinates.toGeo({ ...point, y })
            root.add(model)
            colliders.push({
              id: entity.id,
              type: 'circle',
              center: point,
              radius: 0.2
            })
            continue
          }
          const trunk = new Object3D()
          trunk.position.set(point.x, y + h * 0.38, point.z)
          trunk.scale.set(fig ? 1.1 : 0.18, h * 0.76, fig ? 1.1 : 0.18)
          trunks.push(trunk)
          for (let i = 0; i < 8; i++) {
            const crown = new Object3D(),
              angle = i * 2.4
            crown.position.set(
              point.x + Math.sin(angle) * 1.3,
              y + h * 0.8 + Math.cos(angle) * 0.6,
              point.z + Math.cos(angle) * 1.3
            )
            crown.scale.set(1.6, 1.4 + Math.sin(angle) * 0.3, 1.6)
            crown.rotation.set(Math.sin(i) * 0.2, angle, Math.cos(i) * 0.2)
            crowns.push(crown)
          }
          colliders.push({
            id: entity.id,
            type: 'circle',
            center: point,
            radius: fig ? 1.1 : 0.2
          })
        }
        if (tags.amenity === 'bench') {
          const bench = new Group()
          bench.position.set(point.x, y, point.z)
          addBox(bench, 0, 0.46, 0, 1.7, 0.12, 0.5, materials.wood)
          addBox(bench, 0, 0.8, 0.25, 1.7, 0.6, 0.09, materials.wood)
          addBox(bench, -0.6, 0.23, 0, 0.09, 0.46, 0.4, materials.metal)
          addBox(bench, 0.6, 0.23, 0, 0.09, 0.46, 0.4, materials.metal)
          root.add(bench)
          colliders.push({
            id: entity.id,
            type: 'polygon',
            rings: [
              [
                { x: point.x - 0.9, z: point.z - 0.35 },
                { x: point.x + 0.9, z: point.z - 0.35 },
                { x: point.x + 0.9, z: point.z + 0.35 },
                { x: point.x - 0.9, z: point.z + 0.35 }
              ]
            ]
          })
        }
        if (tags.historic === 'memorial' || tags.historic === 'monument') {
          const memorial = new Group()
          memorial.position.set(point.x, y, point.z)
          addBox(memorial, 0, 0.5, 0, 0.7, 1, 0.7, materials.monument)
          const bust = new Mesh(
            new IcosahedronGeometry(0.22, 1),
            materials.monument
          )
          bust.position.y = 1.6
          bust.castShadow = true
          memorial.add(bust)
          const shoulders = new Mesh(
            new CylinderGeometry(0.18, 0.3, 0.35, 6),
            materials.monument
          )
          shoulders.position.y = 1.25
          shoulders.castShadow = true
          memorial.add(shoulders)
          root.add(memorial)
          colliders.push({
            id: entity.id,
            type: 'circle',
            center: point,
            radius: 0.6
          })
        }
        if (tags.highway === 'street_lamp') {
          const lamp = new Group()
          lamp.position.set(point.x, y, point.z)
          addBox(lamp, 0, 2.4, 0, 0.1, 4.8, 0.1, materials.metal)
          addBox(lamp, 0, 4.8, 0, 0.55, 0.2, 0.55, materials.lamp)
          lamps.push({ x: point.x, y: y + 4.8, z: point.z })
          root.add(lamp)
        }
      }
    }
    // Unsurveyed furniture is explicitly artistic, beside real mapped paths.
    const plaza = data.geography.features.find(
      (entity) => entity.id === 'way/130549883'
    )
    const plazaRings =
      plaza?.geometry.type === 'Polygon'
        ? plaza.geometry.coordinates.map((ring) => localPoints(data, ring))
        : []
    // Full square visual study; candidate beds inferred from mapped paths.
    // The owner draws them once, leaving all original surfaces/colliders intact.
    if (options.summer && plazaRings.length) {
      const box = polygonBounds(plazaRings[0])
      const center = { x: (box.minX + box.maxX) / 2, z: (box.minZ + box.maxZ) / 2 }
      if (owns('way/130549883', center)) {
        const beds = inferPlazaBeds(data, roadWidth)
        for (const bed of beds) summerBeds.push(drape(bed, SUMMER_GARDEN_OFFSET))
        const cover = summerGroundcover(beds, data.ground)
        if (cover.attributes.position.count) {
          const plants = new Mesh(cover, materials.summer[11])
          plants.name = 'Summer · vegetação de canteiros inferidos'
          plants.receiveShadow = true
          root.add(plants)
        } else cover.dispose()
      }
    }
    const furniturePoints: Point[] = []
    for (const path of surfaces) {
      if (artisticFurniture >= 6 || path.width > 2.5 || !plazaRings.length)
        continue
      const dx = path.b.x - path.a.x,
        dz = path.b.z - path.a.z,
        length = Math.hypot(dx, dz)
      if (length < 5) continue
      const nx = -dz / length,
        nz = dx / length
      const point = {
        x: (path.a.x + path.b.x) / 2 + nx * (path.width / 2 + 1),
        z: (path.a.z + path.b.z) / 2 + nz * (path.width / 2 + 1)
      }
      if (
        Math.hypot(point.x, point.z) < 18 ||
        !insideRing(point, plazaRings[0]) ||
        furniturePoints.some(
          (p) => Math.hypot(p.x - point.x, p.z - point.z) < 14
        ) ||
        colliders.some((c) => blocked(point, c, 2))
      )
        continue
      const bench = createUrbanBench(materials)
      bench.position.set(
        point.x,
        data.ground(point.x, point.z) + 0.05,
        point.z
      )
      bench.rotation.y = Math.atan2(nx, nz)
      root.add(bench)
      colliders.push({
        id: `art/bench/${artisticFurniture}`,
        type: 'circle',
        center: point,
        radius: 0.9
      })
      const lamp = createUrbanLamp(materials)
      lamp.position.set(
        point.x + nx * 1.5,
        data.ground(point.x + nx * 1.5, point.z + nz * 1.5),
        point.z + nz * 1.5
      )
      root.add(lamp)
      lamps.push({
        x: lamp.position.x,
        y: lamp.position.y + 4.4,
        z: lamp.position.z
      })
      colliders.push({
        id: `art/lamp/${artisticFurniture}`,
        type: 'circle',
        center: { x: lamp.position.x, z: lamp.position.z },
        radius: 0.26
      })
      furniturePoints.push(point)
      artisticFurniture++
    }
    function batch(
      parts: BufferGeometry[],
      material: typeof materials.ground
    ) {
      if (optimized) {
        partitionPavement(parts, material, root)
        return
      }
      if (!parts.length) return
      const merged = mergeGeometries(parts)
      const mesh = new Mesh(merged, material)
      mesh.receiveShadow = true
      root.add(mesh)
      for (const part of parts) part.dispose()
    }
    batch(paving, materials.paving)
    batch(asphalt, materials.asphalt)
    batch(curbs, materials.curb)
    batch(grass, materials.grass)
    if (summerBeds.length) batch(summerBeds, materials.summer[10])
    function instances(
      objects: Object3D[],
      base: BufferGeometry,
      material: typeof materials.ground,
      shadow: boolean,
      low: BufferGeometry | null = null
    ) {
      if (optimized)
        return partitionInstances(
          objects,
          base,
          low,
          material,
          root,
          lod,
          shadow,
          (mesh, local, original) => {
            if (material === materials.leaf || (options.summer && material === materials.summer[6]))
              mesh.setColorAt(
                local,
                new Color().setHSL(
                  0.23 + (original % 5) * 0.008,
                  0.23,
                  (options.summer ? 0.72 : 0.55) + (original % 7) * 0.025
                )
              )
          }
        )
      if (!objects.length) {
        base.dispose()
        return
      }
      const mesh = new InstancedMesh(base, material, objects.length)
      objects.forEach((object, i) => {
        object.updateMatrix()
        mesh.setMatrixAt(i, object.matrix)
        if (material === materials.leaf || (options.summer && material === materials.summer[6]))
          mesh.setColorAt(
            i,
            new Color().setHSL(
              0.23 + (i % 5) * 0.008,
              0.23,
              (options.summer ? 0.72 : 0.55) + (i % 7) * 0.025
            )
          )
      })
      mesh.castShadow = shadow
      mesh.receiveShadow = true
      mesh.computeBoundingSphere()
      root.add(mesh)
      return {
        setMatrixAt: (index: number, matrix: typeof mesh.matrix) =>
          mesh.setMatrixAt(index, matrix),
        markUpdated: () => {
          mesh.instanceMatrix.needsUpdate = true
        }
      }
    }
    const frames: Object3D[] = [],
      glass: Object3D[] = []
    for (const window of windows.slice(0, 10000)) {
      const frame = new Object3D()
      frame.position.copy(window.point)
      frame.rotation.y = window.yaw
      frames.push(frame)
      const pane = new Object3D()
      pane.position
        .copy(window.point)
        .add(
          new Vector3(
            Math.sin(window.yaw) * 0.09,
            0,
            Math.cos(window.yaw) * 0.09
          )
        )
      pane.rotation.y = window.yaw
      glass.push(pane)
    }
    const windowFrames = instances(
      frames,
      new BoxGeometry(1.15, 1.65, 0.12),
      materials.trim,
      false,
      optimized ? new PlaneGeometry(1.15, 1.65) : null
    )
    const windowGlass = instances(
      glass,
      new BoxGeometry(0.9, 1.4, 0.08),
      materials.glass,
      false,
      optimized ? new PlaneGeometry(0.9, 1.4) : null
    )
    instances(
      trunks,
      new CylinderGeometry(1, 1, 1, 7),
      materials.trunk,
      true
    )
    instances(
      crowns,
      options.summer ? summerLeafCluster('near') : new IcosahedronGeometry(1, 1),
      options.summer ? materials.summer[6] : materials.leaf,
      true,
      optimized ? (options.summer ? summerLeafCluster('far') : new IcosahedronGeometry(1, 0)) : null
    )
    const edgePoints = [
      { x: playable.minX, z: playable.minZ },
      { x: playable.maxX, z: playable.minZ },
      { x: playable.maxX, z: playable.maxZ },
      { x: playable.minX, z: playable.maxZ }
    ]
    const boundaryVertices: Vector3[] = []
    edgePoints.forEach((a, index) => {
      const b = edgePoints[(index + 1) % edgePoints.length],
        steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 8)
      for (let i = 0; i < steps; i++) {
        const x = a.x + ((b.x - a.x) * i) / steps,
          z = a.z + ((b.z - a.z) * i) / steps
        boundaryVertices.push(new Vector3(x, data.ground(x, z) + 0.25, z))
      }
    })
    const edge = new LineLoop(
      new BufferGeometry().setFromPoints(boundaryVertices),
      new LineDashedMaterial({ color: '#e8bb71', dashSize: 3, gapSize: 2 })
    )
    edge.computeLineDistances()
    if (!options.regional) root.add(edge)
    else {
      edge.geometry.dispose()
      edge.material.dispose()
    }
    // Ensure materials with no mapped instances still participate in deterministic disposal.
    root.userData.materials = materials
    root.updateMatrixWorld(true)
    if (data.coast) colliders.push(...coastalColliders(data.coast))
    const footRestrictions: Collider[] = [],
      bikeRestrictions: Collider[] = []
    for (const entity of data.geography.features) {
      if (!entity.tags.highway || entity.geometry.type !== 'LineString')
        continue
      const denyFoot = entity.tags.foot === 'no',
        denyBike = entity.tags.bicycle === 'no'
      if (!denyFoot && !denyBike) continue
      const ps = localPoints(data, entity.geometry.coordinates),
        half = roadWidth(entity) / 2
      for (let i = 1; i < ps.length; i++) {
        const a = ps[i - 1],
          b = ps[i],
          len = Math.hypot(b.x - a.x, b.z - a.z)
        if (!len) continue
        const nx = (-(b.z - a.z) / len) * half,
          nz = ((b.x - a.x) / len) * half
        const restriction: Collider = {
          id: `access/${entity.id}/${i}`,
          type: 'polygon',
          rings: [
            [
              { x: a.x + nx, z: a.z + nz },
              { x: b.x + nx, z: b.z + nz },
              { x: b.x - nx, z: b.z - nz },
              { x: a.x - nx, z: a.z - nz }
            ]
          ]
        }
        if (denyFoot) footRestrictions.push(restriction)
        if (denyBike) bikeRestrictions.push(restriction)
      }
    }
    colliders.forEach((c) => {
      if (c.id.startsWith('coast/'))
        c.id += `/${bounds.minX}:${bounds.minZ}`
    })
    const physicalColliders = [...colliders]
    colliders.push(
      ...cutAccessCrossings(footRestrictions, data.coast?.crossings ?? [])
    )
    const bicycleColliders = [...physicalColliders, ...bikeRestrictions],
      bicycleIndex = new StaticSpatialIndex(
        bicycleColliders,
        colliderBounds
      )
    const collisionIndex = new StaticSpatialIndex(colliders, colliderBounds)
    const areaIndex = new StaticSpatialIndex(areas, (area) =>
      polygonBounds(area.rings[0])
    )
    const surfaceIndex = new StaticSpatialIndex(
      surfaces,
      ({ a, b, width }) => ({
        minX: Math.min(a.x, b.x) - width / 2,
        maxX: Math.max(a.x, b.x) + width / 2,
        minZ: Math.min(a.z, b.z) - width / 2,
        maxZ: Math.max(a.z, b.z) + width / 2
      })
    )
    const exhaustiveStats = {
      collisions: 0,
      surfaces: 0,
      collisionQueries: 0,
      surfaceQueries: 0
    }
    completed = true
    return {
      root,
      lamps,
      colliders,
      collisionSource: optimized
        ? collisionIndex
        : {
            query: () => {
              exhaustiveStats.collisions += colliders.length
              exhaustiveStats.collisionQueries++
              return colliders
            }
          },
      bicycleCollisionSource: optimized
        ? bicycleIndex
        : {
            query: () => {
              exhaustiveStats.collisions += bicycleColliders.length
              exhaustiveStats.collisionQueries++
              return bicycleColliders
            }
          },
      obstacles,
      entityRoots,
      landmarkRoots,
      places,
      playable,
      updateVisuals: (
        camera: import('three').PerspectiveCamera,
        height: number,
        profile: 'balanced' | 'low' | 'high',
        delta: number
      ) => {
        if (optimized) lod.update(camera, height, profile, delta)
      },
      optimizationStats: () => ({ enabled: optimized, ...lod.stats() }),
      // DEM gradient excludes the separate, artistic paving offsets (9–18 cm).
      // Neither the DEM nor its vertical exaggeration is changed by locomotion.
      slope(x: number, z: number) {
        return {
          x: (data.ground(x + 0.25, z) - data.ground(x - 0.25, z)) / 0.5,
          z: (data.ground(x, z + 0.25) - data.ground(x, z - 0.25)) / 0.5
        }
      },
      replaceBuildingVisual(id: string, model: Object3D) {
        const anchor = entityRoots.get(id)
        if (!anchor) return false
        lod.release(anchor)
        anchor.traverse((object) => {
          if (object instanceof Mesh) {
            object.geometry.dispose()
            const index = obstacles.indexOf(object)
            if (index >= 0) obstacles.splice(index, 1)
          }
        })
        anchor.clear()
        anchor.add(model)
        model.traverse((object) => {
          if (object instanceof Mesh) {
            object.castShadow = true
            obstacles.push(object)
          }
        })
        const hidden = new Object3D()
        hidden.scale.setScalar(0)
        hidden.updateMatrix()
        windows.slice(0, 10000).forEach((window, index) => {
          if (window.entityId === id) {
            windowFrames?.setMatrixAt(index, hidden.matrix)
            windowGlass?.setMatrixAt(index, hidden.matrix)
          }
        })
        windowFrames?.markUpdated()
        windowGlass?.markUpdated()
        anchor.updateMatrixWorld(true)
        return true
      },
      surface(x: number, z: number) {
        if (data.coast && !onLand(data.coast, { x, z })) return NaN
        let offset = 0
        const box = { minX: x, maxX: x, minZ: z, maxZ: z }
        const areaCandidates = optimized ? areaIndex.query(box) : areas
        const surfaceCandidates = optimized
          ? surfaceIndex.query(box)
          : surfaces
        if (!optimized) {
          exhaustiveStats.surfaces +=
            areaCandidates.length + surfaceCandidates.length
          exhaustiveStats.surfaceQueries += 2
        }
        for (const area of areaCandidates)
          if (
            insideRing({ x, z }, area.rings[0]) &&
            !area.rings.slice(1).some((ring) => insideRing({ x, z }, ring))
          )
            offset = Math.max(offset, area.offset)
        for (const { a, b, width, offset: height } of surfaceCandidates) {
          const dx = b.x - a.x,
            dz = b.z - a.z,
            t = Math.max(
              0,
              Math.min(
                1,
                ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)
              )
            )
          if (Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < width / 2)
            offset = Math.max(offset, height)
        }
        return data.ground(x, z) + offset
      },
      queryStats() {
        if (!optimized) return { ...exhaustiveStats }
        return {
          collisions:
            collisionIndex.stats.candidates + bicycleIndex.stats.candidates,
          surfaces:
            areaIndex.stats.candidates + surfaceIndex.stats.candidates,
          collisionQueries:
            collisionIndex.stats.queries + bicycleIndex.stats.queries,
          surfaceQueries:
            areaIndex.stats.queries + surfaceIndex.stats.queries
        }
      },
      materials: {
        ...materials,
        get lodMaterials() {
          return [...lod.materials]
        }
      },
      summary: {
        buildings: entityRoots.size,
        trees:
          trunks.length +
          summerTrees +
          Number(landmarkRoots.has(LANDMARK_IDS.figueira)),
        windows: windows.length,
        places: places.length,
        artisticFurniture
      }
    }
  } finally {
    if (!completed) {
      for (const geometry of [...paving, ...asphalt, ...curbs, ...grass, ...summerBeds])
        geometry.dispose()
      regionResources(root, lod.materials, materials).dispose()
    }
  }
}
type LabWorldValue = {
  readonly lamps: readonly { x: number; y: number; z: number }[]
  streaming?: {
    update: (position: Point, velocity: Point) => void
    commit: () => boolean
    snapshot: () => import('./streaming').StreamingSnapshot
    retry: () => void
    dispose: () => void
  }
  root: Group
  colliders: Collider[]
  collisionSource: { query: (box: Bounds) => Collider[] }
  bicycleCollisionSource?: { query: (box: Bounds) => Collider[] }
  obstacles: Mesh[]
  entityRoots: Map<string, Group>
  landmarkRoots: Map<string, Group>
  places: WorldPlace[]
  playable: Bounds
  updateVisuals: (
    camera: import('three').PerspectiveCamera,
    height: number,
    profile: 'balanced' | 'low' | 'high',
    delta: number
  ) => void
  optimizationStats: () => {
    enabled: boolean
    lodNodes: number
    far: number
    transitions: number
  }
  slope: (x: number, z: number) => Point
  replaceBuildingVisual: (id: string, model: Object3D) => boolean
  surface: (x: number, z: number) => number
  queryStats: () => {
    collisions: number
    surfaces: number
    collisionQueries: number
    surfaceQueries: number
  }
  materials: WorldMaterials & {
    readonly lodMaterials: import('three').Material[]
  }
  summary: {
    buildings: number
    trees: number
    windows: number
    places: number
    artisticFurniture: number
  }
}
export type LabWorld = LabWorldValue

export function clipPolygon(input: Point[], bounds: Bounds) {
  let result = input
  for (const [axis, value, sign] of [
    ['x', bounds.minX, 1],
    ['x', bounds.maxX, -1],
    ['z', bounds.minZ, 1],
    ['z', bounds.maxZ, -1]
  ] as const) {
    const clipped: Point[] = []
    for (let i = 0; i < result.length; i++) {
      const a = result[i],
        b = result[(i + 1) % result.length],
        da = (a[axis] - value) * sign,
        db = (b[axis] - value) * sign
      if (da >= 0) clipped.push(a)
      if (da >= 0 !== db >= 0) {
        const t = da / (da - db)
        clipped.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })
      }
    }
    result = clipped
  }
  return result
}
