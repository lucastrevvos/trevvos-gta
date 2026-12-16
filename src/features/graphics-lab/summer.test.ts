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
import { plazaRings } from './plazaLandscape'
import { insideRing } from './physics'
import { summerLeafCluster, summerOutdoorEnvironment } from './summerNature'

test('Summer excludes unsurveyed furniture and beds while retaining mapped anchors, terrain and resource lifetime', async () => {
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
    const invented = (id: string) => /^art\/(bench|lamp)\//.test(id)
    expect(summer.colliders).toEqual(baseline.colliders.filter((c) => !invented(c.id)))
    expect(summer.colliders.some((c) => invented(c.id))).toBe(false)
    expect(summer.playable).toEqual(baseline.playable)
    expect(summer.summary).toEqual({ ...baseline.summary, artisticFurniture: 0 })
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
        expect(insideRing(o.position, plazaRings(data)[0])).toBe(true)
        trees.push(o.name)
      }
    })
    const mapped = g.features.filter((f) =>
      f.tags.natural === 'tree' && f.id !== 'node/5711754286' &&
      raw.owned.includes(f.id) && f.geometry.type === 'Point' &&
      insideRing(localPoints(data, [f.geometry.coordinates])[0], plazaRings(data)[0])
    ).map((f) => f.id)
    expect(trees.sort()).toEqual(mapped.sort())
    expect(trees.length).toBeGreaterThan(1)
    // Coordinates and footprints in the live scene must match the pinned source.
    for (const id of ['way/673893585', 'way/673893584', 'way/985862702',
      'way/673893583', 'node/6310957845', 'node/6310957846',
      'node/6310957847', 'node/6310957848', 'node/5711754286']) {
      const source = g.features.find((f) => f.id === id)
      if (!source || !raw.owned.includes(id)) continue
      const model = summer.root.getObjectByName(id)
      expect(model, id).toBeDefined()
      if (!model) throw Error('Missing mapped anchor ' + id)
      if (source.geometry.type === 'Point') {
        const point = localPoints(data, [source.geometry.coordinates])[0]
        expect(model.position.x).toBeCloseTo(point.x, 6)
        expect(model.position.z).toBeCloseTo(point.z, 6)
      } else if (source.geometry.type === 'Polygon') {
        const points = localPoints(data, source.geometry.coordinates[0])
        expect(model.position.x).toBeCloseTo((Math.min(...points.map((p) => p.x)) + Math.max(...points.map((p) => p.x))) / 2, 6)
        expect(model.position.z).toBeCloseTo((Math.min(...points.map((p) => p.z)) + Math.max(...points.map((p) => p.z))) / 2, 6)
        const collider = summer.colliders.find((c) => c.id === id)
        expect(collider?.type).toBe('polygon')
        if (collider?.type === 'polygon')
          expect(collider.rings[0]).toEqual(points)
      }
    }
    expect(summer.root.getObjectByName('Summer · vegetação de canteiros inferidos')).toBeUndefined()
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

test('Summer foliage shares bounded, deterministic leaf geometry at two levels', () => {
  const near = summerLeafCluster('near'), far = summerLeafCluster('far')
  const repeated = summerLeafCluster('near')
  try {
    expect(near.attributes.position.count).toBe(144 * 5)
    expect(near.index!.count).toBe(144 * 12)
    expect(far.index!.count).toBe(56 * 12)
    expect(near.attributes.normal.count).toBe(near.attributes.position.count)
    expect(near.attributes.color.count).toBe(near.attributes.position.count)
    expect([...near.attributes.position.array]).toEqual([...repeated.attributes.position.array])
    expect([...near.attributes.normal.array].every(Number.isFinite)).toBe(true)
    expect(near.boundingSphere!.radius).toBeLessThan(1.6)
  } finally {
    near.dispose()
    far.dispose()
    repeated.dispose()
  }
})

test('original outdoor environment has bounded linear radiance without a network asset', () => {
  const texture = summerOutdoorEnvironment()
  try {
    const { width, height, data } = texture.image
    if (!data) throw new Error('Expected generated radiance pixels')
    expect([width, height]).toEqual([128, 64])
    expect(data.length).toBe(width * height * 4)
    expect(Array.from(data as Float32Array).every((v) => Number.isFinite(v) && v >= 0 && v <= 2)).toBe(true)
    expect(data[1]).toBeLessThan(data[(height - 1) * width * 4 + 1])
  } finally {
    texture.dispose()
  }
})
