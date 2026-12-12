import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { expect, test } from 'vitest'
import { createCoordinateSystem } from './coordinates'
import { createLabData, parseElevation, parseGeography } from './geography'
import { parseCatalog } from './regionData'
import { regionBounds, regionId } from './streaming'
import { unavailableColliders } from './streamedWorld'
import { moveWithCollisions } from './physics'

const root = 'public/data/graphics-lab/regions/'
test('versioned regions validate hashes, unique ownership, canonical halos and the real corridor', async () => {
  const catalog = parseCatalog(
    JSON.parse(await readFile(root + 'catalog.json', 'utf8'))
  )
  const owners = new Map<string, string>(),
    seen = new Map<string, string>(),
    samples = new Map<string, number>()
  const ids = new Set<string>()
  const regionalFeatures = new Map<
    string,
    ReturnType<typeof parseGeography>['features']
  >()
  for (const spec of catalog.regions) {
    const bytes = await readFile(root + spec.file)
    expect(bytes.byteLength).toBe(spec.bytes)
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(
      spec.sha256
    )
    const payload = JSON.parse(bytes.toString('utf8')),
      g = parseGeography(payload.geography),
      e = parseElevation(payload.elevation)
    regionalFeatures.set(spec.id, g.features)
    const data = createLabData({ ...g, bbox: e.bbox }, e)
    for (const [key, value] of Object.entries(spec.bounds))
      expect(payload.bounds[key]).toBe(value)
    for (const feature of g.features) {
      const serialized = JSON.stringify(feature)
      expect(serialized).not.toMatch(/contact:|"user"|"uid"|"changeset"/)
      if (seen.has(feature.id))
        expect(serialized).toBe(seen.get(feature.id))
      seen.set(feature.id, serialized)
      ids.add(feature.id)
      if (
        !payload.references.some((r: { id: string }) => r.id === feature.id)
      ) {
        expect(owners.has(feature.id)).toBe(false)
        owners.set(feature.id, spec.id)
      }
    }
    for (const x of [spec.bounds.minX, spec.bounds.maxX])
      for (let z = spec.bounds.minZ; z <= spec.bounds.maxZ; z += 4) {
        const key = `${x}:${z}`,
          h = data.ground(x, z)
        if (samples.has(key)) expect(h).toBeCloseTo(samples.get(key)!, 6)
        samples.set(key, h)
      }
    for (const z of [spec.bounds.minZ, spec.bounds.maxZ])
      for (let x = spec.bounds.minX; x <= spec.bounds.maxX; x += 4) {
        const key = `${x}:${z}`,
          h = data.ground(x, z)
        if (samples.has(key)) expect(h).toBeCloseTo(samples.get(key)!, 6)
        samples.set(key, h)
      }
  }
  for (const id of [
    'way/131337293',
    'way/150819853',
    'node/5711754286',
    'relation/2995576',
    'way/156314044',
    'way/454467255'
  ])
    expect(ids.has(id)).toBe(true)
  const source = parseGeography(
    JSON.parse(
      await readFile('scripts/geography/centro-source.json', 'utf8')
    ).geography
  )
  const frame = createCoordinateSystem({
    longitude: catalog.origin[0],
    latitude: catalog.origin[1],
    altitude: catalog.altitude
  })
  for (const feature of source.features)
    if (
      feature.geometry.type === 'Polygon' &&
      (feature.tags.building || feature.tags['building:part'])
    ) {
      const points = feature.geometry.coordinates[0].map(
        ([longitude, latitude]) =>
          frame.toLocal({ longitude, latitude, altitude: 0 })
      )
      const b = {
        minX: Math.min(...points.map((p) => p.x)),
        maxX: Math.max(...points.map((p) => p.x)),
        minZ: Math.min(...points.map((p) => p.z)),
        maxZ: Math.max(...points.map((p) => p.z))
      }
      if (
        b.minX <= catalog.bounds.maxX &&
        b.maxX >= catalog.bounds.minX &&
        b.minZ <= catalog.bounds.maxZ &&
        b.maxZ >= catalog.bounds.minZ
      )
        expect(
          ids.has(feature.id),
          `crossing footprint ${feature.id}`
        ).toBe(true)
    }
  expect(owners.get('relation/2995576')).toBe('-1:0')
  const footprints = source.features.flatMap((f) =>
    f.geometry.type === 'Polygon' &&
    (f.tags.building || f.tags['building:part'])
      ? [
          {
            id: f.id,
            points: f.geometry.coordinates[0].map(([longitude, latitude]) =>
              frame.toLocal({ longitude, latitude, altitude: 0 })
            )
          }
        ]
      : []
  )
  const boxes = new Map(
    footprints.map((f) => [
      f.id,
      {
        minX: Math.min(...f.points.map((p) => p.x)),
        maxX: Math.max(...f.points.map((p) => p.x)),
        minZ: Math.min(...f.points.map((p) => p.z)),
        maxZ: Math.max(...f.points.map((p) => p.z))
      }
    ])
  )
  const overlaps = (a: typeof catalog.bounds, b: typeof catalog.bounds) =>
    a.minX <= b.maxX &&
    a.maxX >= b.minX &&
    a.minZ <= b.maxZ &&
    a.maxZ >= b.minZ
  let seed = 34
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let i = 0; i < 300; i++) {
    const xs = [0, 1].map(
        () =>
          catalog.bounds.minX +
          random() * (catalog.bounds.maxX - catalog.bounds.minX)
      ),
      zs = [0, 1].map(
        () =>
          catalog.bounds.minZ +
          random() * (catalog.bounds.maxZ - catalog.bounds.minZ)
      )
    const swept = {
      minX: Math.max(catalog.bounds.minX, Math.min(...xs) - 0.320001),
      maxX: Math.min(catalog.bounds.maxX, Math.max(...xs) + 0.320001),
      minZ: Math.max(catalog.bounds.minZ, Math.min(...zs) - 0.320001),
      maxZ: Math.min(catalog.bounds.maxZ, Math.max(...zs) + 0.320001)
    }
    const expected = [...boxes]
      .filter(([, b]) => overlaps(b, swept))
      .map(([id]) => id)
      .sort()
    const actual = new Set(
      catalog.regions
        .filter((r) => overlaps(r.bounds, swept))
        .flatMap((r) =>
          regionalFeatures
            .get(r.id)!
            .filter(
              (f) => boxes.has(f.id) && overlaps(boxes.get(f.id)!, swept)
            )
            .map((f) => f.id)
        )
    )
    expect([...actual].sort()).toEqual(expected)
  }
  expect(() => parseCatalog({ ...catalog, size: 512 })).toThrow()
  expect(() =>
    parseCatalog({
      ...catalog,
      regions: [{ ...catalog.regions[0], file: '../../secret.json' }]
    })
  ).toThrow()
})

test('WGS84 roundtrip and independent ECEF/ENU comparison bound the local projection', () => {
  const origin = { longitude: -48.54975, latitude: -27.5975, altitude: 0 },
    cs = createCoordinateSystem(origin)
  function ecef(lon: number, lat: number) {
    const r = Math.PI / 180,
      l = lon * r,
      p = lat * r,
      n = 6378137 / Math.sqrt(1 - 6.69437999014e-3 * Math.sin(p) ** 2)
    return [
      n * Math.cos(p) * Math.cos(l),
      n * Math.cos(p) * Math.sin(l),
      n * (1 - 6.69437999014e-3) * Math.sin(p)
    ]
  }
  const o = ecef(origin.longitude, origin.latitude),
    l = (origin.longitude * Math.PI) / 180,
    p = (origin.latitude * Math.PI) / 180
  const error = (x: number, z: number) => {
    const geo = cs.toGeo({ x, y: 0, z }),
      back = cs.toLocal(geo),
      q = ecef(geo.longitude, geo.latitude).map((n, i) => n - o[i])
    expect(back.x).toBeCloseTo(x, 6)
    expect(back.z).toBeCloseTo(z, 6)
    const east = -Math.sin(l) * q[0] + Math.cos(l) * q[1],
      north =
        -Math.sin(p) * Math.cos(l) * q[0] -
        Math.sin(p) * Math.sin(l) * q[1] +
        Math.cos(p) * q[2]
    return Math.hypot(x - east, z + north)
  }
  for (const x of [-640, -128, 128, 384])
    for (const z of [-384, 128, 384]) expect(error(x, z)).toBeLessThan(0.08)
  expect(error(10000, 10000)).toBeGreaterThan(5)
  expect(error(50000, 50000)).toBeGreaterThan(100)
})

test.each([10, 30, 60, 144])(
  'unready region blocks continuous sweeps and slides at %iHz, then opens without teleport',
  (hz) => {
    const specs = [
      {
        id: '0:0',
        bounds: regionBounds(0, 0),
        bytes: 100,
        dependencies: []
      },
      {
        id: '1:0',
        bounds: regionBounds(1, 0),
        bytes: 100,
        dependencies: []
      }
    ]
    let ready = false,
      position = { x: 125, z: 0 }
    const source = {
      query: (box: Parameters<typeof unavailableColliders>[2]) =>
        unavailableColliders(specs, (id) => id === '0:0' || ready, box)
    }
    const bounds = { minX: -128, maxX: 384, minZ: -128, maxZ: 128 }
    for (let i = 0; i < hz * 2; i++)
      position = moveWithCollisions(
        position,
        4.5 / hz,
        1 / hz,
        source,
        bounds
      ).point
    expect(position.x).toBeLessThan(128 - 0.319)
    expect(position.z).toBeGreaterThan(1.5)
    const stopped = { ...position }
    ready = true
    for (let i = 0; i < hz; i++)
      position = moveWithCollisions(
        position,
        4.5 / hz,
        0,
        source,
        bounds
      ).point
    expect(position.x - stopped.x).toBeCloseTo(4.5, 5)
    expect(regionId(position)).toBe('1:0')
  }
)
