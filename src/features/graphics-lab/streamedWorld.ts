import {createBridgeVisual} from '../city/bridgeModel'
import {connectedDeckHeight} from '../city/bridgePassage'
import {disposeCharacter} from '../../shared/avatarAsset'
import {cityCoreData} from '../city/cityCore'
import { Group } from 'three'
import { createMaterials } from './materials'
import { disposePalette, regionResources } from './regionResources'
import {
  catalogData,
  loadRegion,
  type CatalogRegion,
  type RegionCatalog
} from './regionData'
import { createWorldAsync, type LabWorld } from './world'
import {
  RegionStreamer,
  regionId,
  regionBounds,
  type RegionSpec
} from './streaming'
import { type Collider } from './physics'
import type { Bounds, LabData, Point } from './geography'
import { playableBounds } from './player'

const intersects = (a: Bounds, b: Bounds) =>
  a.minX <= b.maxX &&
  a.maxX >= b.minX &&
  a.minZ <= b.maxZ &&
  a.maxZ >= b.minZ
export function unavailableColliders(
  specs: RegionSpec[],
  ready: (id: string) => boolean,
  box: Bounds
): Collider[] {
  const minX = Math.floor((box.minX + 128 - 1e-7) / 256),
    maxX = Math.floor((box.maxX + 128) / 256),
    minZ = Math.floor((box.minZ + 128 - 1e-7) / 256),
    maxZ = Math.floor((box.maxZ + 128) / 256)
  const guards: Collider[] = []
  const add = (id: string, b: Bounds) =>
    guards.push({
      id: `stream/${id}`,
      type: 'polygon',
      bounds: b,
      rings: [
        [
          { x: b.minX, z: b.minZ },
          { x: b.maxX, z: b.minZ },
          { x: b.maxX, z: b.maxZ },
          { x: b.minX, z: b.maxZ }
        ]
      ]
    })
  if ((maxX - minX + 1) * (maxZ - minZ + 1) > 4096) {
    add('query-limit', box)
    return guards
  }
  for (let x = minX; x <= maxX; x++)
    for (let z = minZ; z <= maxZ; z++) {
      const id = `${x}:${z}`,
        spec = specs.find((s) => s.id === id)
      if (!spec || !ready(id)) add(id, regionBounds(x, z))
    }
  return guards
}
export async function createStreamingWorld(
  c: RegionCatalog,
  signal: AbortSignal,
  initial: Point,
  onData: (data: LabData) => void,
  optimized = true,
  cityCore=false
): Promise<LabWorld> {
  if (!c.regions.some((s) => s.id === regionId(initial)))
    throw Error('Posição inicial fora do catálogo')
  const root = new Group(),
    palette = createMaterials(),
    metadata = catalogData(c)
  const bridge=c.variant==='mainland'?createBridgeVisual(connectedDeckHeight):undefined
  if(bridge)root.add(bridge)
  const active = new Map<string, { world: LabWorld; data: LabData }>()
  const obstacles: LabWorld['obstacles'] = [],
    places: LabWorld['places'] = [],
    entityRoots: LabWorld['entityRoots'] = new Map(),
    landmarkRoots: LabWorld['landmarkRoots'] = new Map()
  let buildQueue = Promise.resolve(),
    dead = false
  const retired = {
    collisions: 0,
    surfaces: 0,
    collisionQueries: 0,
    surfaceQueries: 0
  }
  const manager = new RegionStreamer(c.regions, async (raw, abort) => {
    const spec = raw as CatalogRegion,
      rawData = await loadRegion(spec, c, abort),
      data=cityCore?{...rawData,...cityCoreData(rawData)}:rawData
    const previous = buildQueue
    let release!: () => void
    buildQueue = new Promise<void>((resolve) => {
      release = resolve
    })
    await previous
    try {
      abort.throwIfAborted()
      const world = await createWorldAsync(
        data,
        optimized,
        { palette, regional: true, ownedIds: data.ownedIds, cityCore, elevatedBridge:c.variant==='mainland' },
        abort
      )
      const resources = regionResources(
        world.root,
        world.materials.lodMaterials,
        palette
      )
      return {
        bytes: resources.bytes + spec.bytes,
        activate() {
          active.set(spec.id, { world, data })
          root.add(world.root)
        },
        dispose() {
          if (active.delete(spec.id)) {
            const stats = world.queryStats()
            for (const key of Object.keys(
              retired
            ) as (keyof typeof retired)[])
              retired[key] += stats[key]
          }
          resources.dispose()
        }
      }
    } finally {
      release()
    }
  })
  function commit() {
    if (!manager.commit()) return false
    obstacles.length = 0
    places.length = 0
    entityRoots.clear()
    landmarkRoots.clear()
    const features = new Map<
        string,
        LabData['geography']['features'][number]
      >(),
      placeIds = new Set<string>()
    for (const { world, data } of active.values()) {
      obstacles.push(...world.obstacles)
      for (const [id, anchor] of world.entityRoots)
        entityRoots.set(id, anchor)
      for (const [id, anchor] of world.landmarkRoots)
        landmarkRoots.set(id, anchor)
      for (const place of world.places)
        if (!placeIds.has(place.id)) {
          places.push(place)
          placeIds.add(place.id)
        }
      for (const feature of data.geography.features)
        features.set(feature.id, feature)
    }
    onData({
      ...metadata,
      geography: { ...metadata.geography, features: [...features.values()] }
    })
    return true
  }
  function dispose() {
    if (dead) return
    dead = true
    manager.dispose()
    if(bridge)disposeCharacter(bridge)
    root.clear()
    active.clear()
    obstacles.length = 0
    disposePalette(palette)
    signal.removeEventListener('abort', dispose)
  }
  signal.addEventListener('abort', dispose, { once: true })
  manager.update(initial, { x: 0, z: 0 })
  const initialRequired = new Set([
    regionId(initial),
    ...(c.regions.find((r) => r.id === regionId(initial))?.dependencies ??
      [])
  ])
  try {
    while (!manager.ready(regionId(initial))) {
      signal.throwIfAborted()
      commit()
      if (
        manager
          .snapshot()
          .states.some(
            (entry) =>
              initialRequired.has(entry.id) && entry.state === 'error'
          )
      )
        throw new Error('Região inicial indisponível')
      await new Promise<void>((resolve) => setTimeout(resolve, 5))
    }
  } catch (error) {
    dispose()
    throw error
  }
  const worldAt = (x: number, z: number) =>
    active.get(regionId({ x, z }))?.world
  const surface = (x: number, z: number) =>
    x < c.bounds.minX ||
    x > c.bounds.maxX ||
    z < c.bounds.minZ ||
    z > c.bounds.maxZ
      ? NaN
      : (worldAt(x, z)?.surface(x, z) ?? NaN)
  let last: Point = { x: Infinity, z: Infinity }
  const sourceFor = (bicycle = false) => ({
    query(box: Bounds) {
      const colliders = new Map<string, Collider>()
      for (const spec of c.regions)
        if (intersects(spec.bounds, box)) {
          const w = active.get(spec.id)?.world
          for (const collider of (bicycle
            ? (w?.bicycleCollisionSource ?? w?.collisionSource)
            : w?.collisionSource
          )?.query(box) ?? [])
            colliders.set(collider.id, collider)
        }
      for (const collider of unavailableColliders(
        c.regions,
        (id) => manager.ready(id),
        box
      ))
        colliders.set(collider.id, collider)
      return [...colliders.values()].sort((a, b) =>
        a.id.localeCompare(b.id)
      )
    }
  })
  return {
    root,
    bridgeReady:c.variant==='mainland'?(x,z)=>manager.ready(regionId({x,z})):undefined,
    get lamps() {
      return [...active.values()].flatMap(({ world }) => world.lamps)
    },
    obstacles,
    places,
    entityRoots,
    landmarkRoots,
    colliders: [],
    playable: playableBounds(c.bounds),
    collisionSource: sourceFor(),
    bicycleCollisionSource: sourceFor(true),
    surface,
    slope: (x, z) => worldAt(x, z)?.slope(x, z) ?? { x: 0, z: 0 },
    updateVisuals: (camera, height, profile, delta) => {
      for (const { world } of active.values())
        world.updateVisuals(camera, height, profile, delta)
    },
    optimizationStats: () =>
      [...active.values()].reduce(
        (sum, { world }) => {
          const s = world.optimizationStats()
          return {
            ...sum,
            lodNodes: sum.lodNodes + s.lodNodes,
            far: sum.far + s.far,
            transitions: sum.transitions + s.transitions
          }
        },
        { enabled: optimized, lodNodes: 0, far: 0, transitions: 0 }
      ),
    queryStats: () =>
      [...active.values()].reduce(
        (sum, { world }) => {
          const s = world.queryStats()
          return {
            collisions: sum.collisions + s.collisions,
            surfaces: sum.surfaces + s.surfaces,
            collisionQueries: sum.collisionQueries + s.collisionQueries,
            surfaceQueries: sum.surfaceQueries + s.surfaceQueries
          }
        },
        { ...retired }
      ),
    replaceBuildingVisual: (id, model) => {
      for (const { world } of active.values())
        if (world.replaceBuildingVisual(id, model)) return true
      return false
    },
    materials: {
      ...palette,
      get lodMaterials() {
        return [...active.values()].flatMap(
          ({ world }) => world.materials.lodMaterials
        )
      }
    },
    summary: {
      buildings: 0,
      trees: 0,
      windows: 0,
      places: 0,
      artisticFurniture: 0
    },
    streaming: {
      update(position, velocity) {
        if (Math.hypot(position.x - last.x, position.z - last.z) >= 2) {
          last = { ...position }
          manager.update(position, velocity)
        }
      },
      commit,
      snapshot: () => manager.snapshot(),
      retry: () => manager.retry(),
      dispose
    }
  }
}
