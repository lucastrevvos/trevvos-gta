import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { expect, test } from 'vitest'
import { createCoordinateSystem } from './coordinates'
import { parseCatalog, type RegionCatalog } from './regionData'
import {
  RegionStreamer,
  regionBounds,
  regionId,
  distanceToRegion,
  type RegionSpec
} from './streaming'

interface Plan {
  runtimeEnabled: boolean
  runtimeCatalogSha256: string
  projection: {
    controls: {
      coordinate: [number, number]
      geodesicFromOriginMeters: number
      withinRuntimeAxisGuard: boolean
    }[]
  }
  cells: { combined: string[] }
}
const plan: Plan = JSON.parse(
  await readFile('docs/graphics-lab/district-46/plan.json', 'utf8')
)

test('geodetic district controls retain metric orientation, roundtrip and compatibility', () => {
  const cs = createCoordinateSystem({
    longitude: -48.54975,
    latitude: -27.5975,
    altitude: 13.496
  })
  for (const control of plan.projection.controls) {
    const [longitude, latitude] = control.coordinate,
      local = cs.toLocal({ longitude, latitude, altitude: 13.496 }),
      back = cs.toGeo(local)
    expect(back.longitude).toBeCloseTo(longitude, 10)
    expect(back.latitude).toBeCloseTo(latitude, 10)
    expect(local.y).toBe(0)
    // Stored controls are computed by independent WGS84 Vincenty, not the runtime inverse.
    expect(
      Math.abs(
        Math.hypot(local.x, local.z) - control.geodesicFromOriginMeters
      )
    ).toBeLessThan(1)
  }
  expect(
    cs.toLocal({ ...cs.origin, longitude: cs.origin.longitude + 0.001 }).x
  ).toBeGreaterThan(98)
  expect(
    cs.toLocal({ ...cs.origin, latitude: cs.origin.latitude + 0.001 }).z
  ).toBeLessThan(-110)
})

test('candidate metadata fits existing limits but does not activate or alter runtime catalog', async () => {
  const bytes = await readFile(
      'public/data/graphics-lab/regions/catalog.json'
    ),
    current: RegionCatalog = parseCatalog(
      JSON.parse(bytes.toString('utf8'))
    )
  expect(plan.runtimeEnabled).toBe(false)
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(
    plan.runtimeCatalogSha256
  )
  expect(current.regions).toHaveLength(12)
  const proposed = {
    ...current,
    regions: plan.cells.combined.map((id) => {
      const [x, z] = id.split(':').map(Number)
      return {
        id,
        bounds: regionBounds(x, z),
        bytes: 1,
        sha256: '0'.repeat(64),
        file: id.replace(':', '_') + '.json',
        dependencies: []
      }
    })
  }
  expect(parseCatalog(proposed).regions).toHaveLength(22)
  // Bridge control is metrically reasonable but outside the explicitly audited runtime guard.
  expect(plan.projection.controls.at(-1)?.withinRuntimeAxisGuard).toBe(
    false
  )
  expect(() =>
    parseCatalog({
      ...proposed,
      regions: [
        {
          ...proposed.regions[0],
          id: '-8:0',
          file: '-8_0.json',
          bounds: regionBounds(-8, 0)
        }
      ]
    })
  ).toThrow('Projeção exige nova validação')
})

test('larger synthetic catalog preserves exhaustive selection, dependencies and bounded ownership', async () => {
  const catalog: RegionSpec[] = Array.from({ length: 4096 }, (_, i) => ({
    id: `${(i % 64) - 32}:${Math.floor(i / 64) - 32}`,
    bounds: regionBounds((i % 64) - 32, Math.floor(i / 64) - 32),
    bytes: 100,
    dependencies: ['0:0']
  }))
  for (let i = 0; i < 24; i++) {
    const position = { x: i % 2 ? 128 : i * 107 - 1200, z: i * 53 - 800 },
      velocity = { x: Math.sin(i) * 6, z: Math.cos(i) * 6 },
      protectedIds = new Set([regionId(position), '0:0']),
      lead = Math.min(
        6,
        4 + Math.max(0, Math.hypot(velocity.x, velocity.z) - 4.5) * 1.3
      ),
      predicted = {
        x: position.x + velocity.x * lead,
        z: position.z + velocity.z * lead
      },
      rank = (s: RegionSpec) =>
        protectedIds.has(s.id)
          ? -1000
          : Math.min(
              distanceToRegion(position, s.bounds),
              distanceToRegion(predicted, s.bounds)
            ),
      candidates = catalog
        .filter((s) => rank(s) <= 145)
        .sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id)),
      expectedIds = new Set<string>()
    for (const s of candidates) {
      if (new Set([...expectedIds, s.id, ...s.dependencies]).size <= 6) {
        expectedIds.add(s.id)
        s.dependencies.forEach((id) => expectedIds.add(id))
      }
    }
    const ranks = new Map(catalog.map((s) => [s.id, rank(s)])),
      expected = [...expectedIds].sort(
        (a, b) => ranks.get(a)! - ranks.get(b)!
      ),
      requests: string[] = [],
      active = new Set<string>()
    let resources = 0
    const manager = new RegionStreamer(catalog, async (spec) => {
      requests.push(spec.id)
      resources++
      return {
        bytes: 100,
        activate() {
          active.add(spec.id)
        },
        dispose() {
          active.delete(spec.id)
          resources--
        }
      }
    })
    manager.update(position, velocity)
    for (let n = 0; n < 30; n++) await Promise.resolve()
    manager.commit()
    expect(requests).toEqual(expected)
    expect(active.size).toBe(expected.length)
    expect(manager.snapshot().peak).toBeLessThanOrEqual(6)
    expect(manager.snapshot().bytes).toBeLessThanOrEqual(600)
    manager.dispose()
    expect(resources).toBe(0)
    expect(active.size).toBe(0)
  }
})
