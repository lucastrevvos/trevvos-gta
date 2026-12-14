import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { test, expect } from 'vitest'
import * as pc from 'polygon-clipping'
import { parseCatalog } from './regionData'
import { parseCoastalMask, onLand } from './coast'
import { createLabData, parseElevation, parseGeography } from './geography'
import { createWorld } from './world'
import { regionResources } from './regionResources'
import { blocked, moveWithCollisions } from './physics'
import { unavailableColliders } from './streamedWorld'
import { regionBounds } from './streaming'

const read = async (path: string) =>
  JSON.parse(await readFile(path, 'utf8'))
const base = 'public/data/graphics-lab/coastal/'
test('pilot payloads preserve sources, unique ownership and all canonical DEM halos', async () => {
  const catalog = parseCatalog(await read(base + 'catalog.json')),
    rawMask = await read(base + 'mask.json'),
    mask = parseCoastalMask(rawMask),
    core = await read('scripts/geography/centro-source.json'),
    canonical = await read('scripts/geography/district-dem.json'),
    owners = new Set<string>(),
    heights = new Map<string, number>(),
    original = new Map<string, string>(
      core.geography.features.map((f: { id: string }) => [
        f.id,
        JSON.stringify(f)
      ])
    )
  expect(catalog.regions).toHaveLength(22)
  const cells = catalog.regions.map((s) => s.id.split(':').map(Number))
  let gaps = 0
  for (
    let x = Math.min(...cells.map((p) => p[0]));
    x <= Math.max(...cells.map((p) => p[0]));
    x++
  )
    for (
      let z = Math.min(...cells.map((p) => p[1]));
      z <= Math.max(...cells.map((p) => p[1]));
      z++
    )
      if (!catalog.regions.some((s) => s.id === `${x}:${z}`)) {
        gaps++
        expect(
          unavailableColliders(
            catalog.regions,
            () => true,
            regionBounds(x, z)
          ).some((c) => c.id === `stream/${x}:${z}`)
        ).toBe(true)
      }
  expect(gaps).toBe(6)
  expect(pc.intersection(mask.land, mask.water)).toHaveLength(0)
  const [west, north, east, south] = rawMask.frame
  expect(
    pc.xor(
      [
        [
          [
            [west, north],
            [east, north],
            [east, south],
            [west, south],
            [west, north]
          ]
        ]
      ],
      mask.land,
      mask.water,
      mask.unknown
    )
  ).toHaveLength(0)
  expect(mask.unknown).toHaveLength(0)
  for (const spec of catalog.regions) {
    const raw = await readFile(base + spec.file),
      p = JSON.parse(raw.toString('utf8'))
    expect(raw.length).toBe(spec.bytes)
    expect(createHash('sha256').update(raw).digest('hex')).toBe(spec.sha256)
    parseCoastalMask(p.coast)
    for (const id of p.owned) {
      expect(owners.has(id)).toBe(false)
      owners.add(id)
    }
    for (const f of p.geography.features)
      if (original.has(f.id))
        expect(JSON.stringify(f)).toBe(original.get(f.id))
    for (let row = 0; row < 129; row++)
      for (let col = 0; col < 129; col++) {
        const x = spec.bounds.minX - 128 + col * 4,
          z = spec.bounds.maxZ + 128 - row * 4,
          key = `${x}:${z}`,
          v = p.elevation.values[row * 129 + col]
        if (
          v !== (core.dem.heights[key] ?? canonical.heights[key]) ||
          (heights.has(key) && v !== heights.get(key))
        )
          throw Error(
            `Canonical DEM / shared halo mismatch at ${key} in ${spec.id}`
          )
        heights.set(key, v)
      }
  }
  // Real planned pedestrian endpoint is land; the adjacent sea has no support.
  expect(onLand(mask, { x: -379.94287, z: -1208.548648 })).toBe(true)
  expect(onLand(mask, { x: -380, z: -1280 })).toBe(false)
}, 15000)

test('generated coastal world denies water support, restricts modalities and disposes graphics', async () => {
  const p = await read(base + '-1_-5.json'),
    g = parseGeography(p.geography),
    e = parseElevation(p.elevation),
    data = {
      ...createLabData({ ...g, bbox: e.bbox }, e),
      geography: g,
      bounds: p.bounds,
      coast: parseCoastalMask(p.coast)
    },
    world = createWorld(data, true, {
      regional: true,
      ownedIds: new Set<string>(p.owned)
    })
  try {
    expect(Number.isFinite(world.surface(-380, -1208.55))).toBe(true)
    expect(Number.isFinite(world.surface(-380, -1280))).toBe(false)
    const box = { minX: -381, maxX: -379, minZ: -1209.5, maxZ: -1207.5 },
      point = { x: -379.94287, z: -1208.548648 }
    expect(
      world
        .bicycleCollisionSource!.query(box)
        .some((c) => c.id.startsWith('access/') && blocked(point, c, 1.05))
    ).toBe(true)
    expect(
      world.collisionSource
        .query(box)
        .some((c) => c.id.startsWith('access/') && blocked(point, c))
    ).toBe(false)
    const start = { x: -211.853815, z: -1267.512241 },
      end = { x: -216.90853, z: -1274.227508 }
    expect(
      moveWithCollisions(
        start,
        end.x - start.x,
        end.z - start.z,
        world.collisionSource,
        world.playable
      ).point.z
    ).toBeCloseTo(end.z, 2)
  } finally {
    regionResources(
      world.root,
      world.materials.lodMaterials,
      world.materials
    ).dispose()
  }
}, 15000)
