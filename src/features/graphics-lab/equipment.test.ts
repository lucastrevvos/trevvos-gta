import { test, expect, vi } from 'vitest'
import { readFile } from 'node:fs/promises'
import { Box3, Mesh } from 'three'
import { EQUIPMENT, createEquipmentModel } from './equipment'
import { createMaterials } from './materials'
import {
  createLabData,
  parseGeography,
  parseElevation,
  localPoints
} from './geography'
import { createWorld } from './world'
import { regionResources, disposePalette } from './regionResources'
import { blocked } from './physics'

test('three referenced exteriors preserve OSM anchors, metric proportions and bounded batched resources', async () => {
  const p = JSON.parse(
      await readFile('public/data/graphics-lab/coastal/0_0.json', 'utf8')
    ),
    data = createLabData(
      { ...parseGeography(p.geography), bbox: p.elevation.bbox },
      parseElevation(p.elevation)
    ),
    m = createMaterials()
  try {
    for (const [id, spec] of Object.entries(EQUIPMENT)) {
      const f = p.geography.features.find(
          (f: { id: string }) => f.id === id
        ),
        ring = localPoints(data, f.geometry.coordinates[0]),
        model = createEquipmentModel(id, ring, data.ground, m)!
      expect(model.userData.detail).toBe('specific-equipment')
      const bbox = new Box3().setFromObject(model)
      expect(bbox.max.y - model.position.y).toBeLessThan(spec.height + 0.6)
      expect(bbox.min.x).toBeGreaterThanOrEqual(
        Math.min(...ring.map((p) => p.x)) - 0.3
      )
      expect(bbox.max.x).toBeLessThanOrEqual(
        Math.max(...ring.map((p) => p.x)) + 0.3
      )
      let meshes = 0,
        triangles = 0
      const geometries = new Set<Mesh['geometry']>()
      model.traverse((o) => {
        if (o instanceof Mesh) {
          meshes++
          geometries.add(o.geometry)
          triangles +=
            (o.geometry.index?.count ??
              o.geometry.attributes.position.count) / 3
        }
      })
      expect(meshes).toBeLessThanOrEqual(8)
      expect(triangles).toBeLessThan(15000)
      const disposal = [...geometries].map((g) => vi.spyOn(g, 'dispose'))
      const release = regionResources(model, [], m)
      release.dispose()
      release.dispose()
      for (const dispose of disposal) expect(dispose).toHaveBeenCalledOnce()
    }
  } finally {
    disposePalette(m)
  }
})

test('regional ownership draws each equipment once, removes generic building and preserves footprint collision/disposal', async () => {
  for (const dataset of ['regions', 'coastal']) {
    const p = JSON.parse(
        await readFile(
          `public/data/graphics-lab/${dataset}/0_0.json`,
          'utf8'
        )
      ),
      g = parseGeography(p.geography),
      e = parseElevation(p.elevation),
      data = {
        ...createLabData({ ...g, bbox: e.bbox }, e),
        geography: {
          ...g,
          features: g.features.filter((f) => Object.hasOwn(EQUIPMENT, f.id))
        },
        bounds: p.bounds
      },
      world = createWorld(data, true, {
        regional: true,
        ownedIds: new Set(p.owned)
      })
    for (const id of Object.keys(EQUIPMENT)) {
      const model = world.entityRoots.get(id)!
      expect(model.userData.detail).toBe('specific-equipment')
      expect(world.colliders.filter((c) => c.id === id)).toHaveLength(1)
      expect(
        blocked(
          { x: model.position.x, z: model.position.z },
          world.colliders.find((c) => c.id === id)!,
          0.32
        )
      ).toBe(true)
      const seen: string[] = []
      world.root.traverse((o) => {
        if (o.name === id) seen.push(o.name)
      })
      expect(seen).toEqual([id])
    }
    const materialDispose = vi.spyOn(
      world.materials.equipmentMetal,
      'dispose'
    )
    regionResources(
      world.root,
      world.materials.lodMaterials,
      world.materials
    ).dispose()
    expect(materialDispose).not.toHaveBeenCalled()
    disposePalette(world.materials)
    expect(materialDispose).toHaveBeenCalledOnce()
  }
}, 15000)

test('inventory never invents coordinates for unconfirmed furniture and preserves source geometries/only three implementation IDs', async () => {
  const inventory = JSON.parse(
      await readFile('docs/graphics-lab/praca-xv/inventory.json', 'utf8')
    ),
    source = JSON.parse(
      await readFile('scripts/geography/centro-source.json', 'utf8')
    )
  expect(
    inventory.elements
      .filter(
        (e: { implementation: string }) =>
          e.implementation === 'implemented-exterior'
      )
      .map((e: { id: string }) => e.id)
      .sort()
  ).toEqual(Object.keys(EQUIPMENT).sort())
  for (const e of inventory.elements) {
    if (e.geometry)
      expect(e.geometry).toEqual(
        source.geography.features.find((f: { id: string }) => f.id === e.id)
          .geometry
      )
    else {
      expect(e.coordinate).toBeNull()
      expect(e.implementation).toBe('pending-survey')
    }
    expect(e.confidence.currentState).toBeTruthy()
  }
})
