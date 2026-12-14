import { readFile } from 'node:fs/promises'
import { Box3, Mesh } from 'three'
import { expect, test, vi } from 'vitest'
import {
  createLabData,
  localPoints,
  parseElevation,
  parseGeography
} from './geography'
import { createWorld } from './world'
import { disposePalette, regionResources } from './regionResources'
import { inSummerSlice } from './summerMaterials'

test('summer replaces only the local visuals, preserving real footprint collisions, terrain, owners and resource lifetime', async () => {
  const raw = JSON.parse(
    await readFile('public/data/graphics-lab/coastal/0_0.json', 'utf8')
  )
  const g = parseGeography(raw.geography),
    e = parseElevation(raw.elevation)
  const data = {
    ...createLabData({ ...g, bbox: e.bbox }, e),
    bounds: raw.bounds
  }
  const worlds = [false, true].map((summer) =>
    createWorld(data, true, {
      summer,
      regional: true,
      ownedIds: new Set<string>(raw.owned)
    })
  )
  const leases = worlds.map((world) =>
    regionResources(
      world.root,
      world.materials.lodMaterials,
      world.materials
    )
  )
  const materials = worlds[1].materials.summer.map((m) =>
    vi.spyOn(m, 'dispose')
  )
  try {
    const [baseline, summer] = worlds
    expect(summer.colliders).toEqual(baseline.colliders)
    expect(summer.playable).toEqual(baseline.playable)
    expect(summer.summary).toEqual(baseline.summary)
    for (let x = 8; x <= 40; x += 2)
      for (let z = -70; z <= -38; z += 2) {
        expect(summer.surface(x, z)).toBe(baseline.surface(x, z))
        expect(summer.slope(x, z)).toEqual(baseline.slope(x, z))
      }
    const kiosk = summer.entityRoots.get('way/673893585')!
    expect(kiosk.userData.detail).toBe('summer-equipment')
    expect(kiosk.position).toEqual(
      baseline.entityRoots.get(kiosk.name)!.position
    )
    const source = g.features.find((f) => f.id === kiosk.name)!
    if (source.geometry.type !== 'Polygon')
      throw Error('Expected pinned kiosk footprint')
    const ring = localPoints(data, source.geometry.coordinates[0]),
      box = new Box3().setFromObject(kiosk)
    expect(box.min.x).toBeGreaterThan(
      Math.min(...ring.map((p) => p.x)) - 0.15
    )
    expect(box.max.x).toBeLessThan(Math.max(...ring.map((p) => p.x)) + 0.15)
    const trees: string[] = []
    summer.root.traverse((o) => {
      if (o.userData.detail === 'summer-tree') {
        expect(inSummerSlice(o.position)).toBe(true)
        trees.push(o.name)
      }
    })
    expect(trees).toEqual(['node/9113972647'])
    const geometries = new Set<Mesh['geometry']>()
    summer.root.traverse((o) => {
      if (o instanceof Mesh) geometries.add(o.geometry)
    })
    const disposals = [...geometries].map((g) => vi.spyOn(g, 'dispose'))
    const resources = leases[1]
    expect(resources.bytes - leases[0].bytes).toBeLessThan(4 * 1024 * 1024)
    resources.dispose()
    resources.dispose()
    disposals.forEach((d) => expect(d).toHaveBeenCalledOnce())
    materials.forEach((d) => expect(d).not.toHaveBeenCalled())
  } finally {
    leases.forEach((lease) => lease.dispose())
    worlds.forEach((world) => disposePalette(world.materials))
  }
  materials.forEach((d) => expect(d).toHaveBeenCalledOnce())
}, 15000)
