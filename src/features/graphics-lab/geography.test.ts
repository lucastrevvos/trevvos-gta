import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { expect, test } from 'vitest'
import { createCoordinateSystem } from './coordinates'
import {
  buildingHeight,
  createLabData,
  parseElevation,
  parseGeography,
  sampleElevation
} from './geography'

test.each([
  { longitude: -48.54975, latitude: -27.5975, altitude: 13.496 },
  { longitude: -43.1729, latitude: -22.9068, altitude: 5 },
  { longitude: -46.6333, latitude: -23.5505, altitude: 760 }
])('conversão bidirecional em cidades brasileiras: $latitude', (origin) => {
  const system = createCoordinateSystem(origin)
  for (const position of [
    { x: 0, y: 0, z: 0 },
    { x: 150, y: 10, z: -170 },
    { x: -180, y: -5, z: 200 }
  ]) {
    const geographic = system.toGeo(position),
      roundtrip = system.toLocal(geographic)
    expect(roundtrip.x).toBeCloseTo(position.x, 6)
    expect(roundtrip.y).toBeCloseTo(position.y, 6)
    expect(roundtrip.z).toBeCloseTo(position.z, 6)
  }
  expect(system.toGeo({ x: 10, y: 0, z: 0 }).longitude).toBeGreaterThan(
    origin.longitude
  )
  expect(system.toGeo({ x: 0, y: 0, z: -10 }).latitude).toBeGreaterThan(
    origin.latitude
  )
})
test('escala WGS84 conhecida no equador e validação de coordenadas', () => {
  const system = createCoordinateSystem({
    longitude: 0,
    latitude: 0,
    altitude: 0
  })
  expect(
    system.toLocal({ longitude: 0.001, latitude: 0, altitude: 1 }).x
  ).toBeCloseTo(111.31949, 4)
  expect(
    system.toLocal({ longitude: 0, latitude: 0.001, altitude: 1 }).z
  ).toBeCloseTo(-110.57428, 4)
  expect(() => system.toGeo({ x: NaN, y: 0, z: 0 })).toThrow()
  expect(() =>
    createCoordinateSystem({ longitude: 0, latitude: 90, altitude: 0 })
  ).toThrow()
})
test('DEM bilinear preserva extremos/nível do mar e rejeita dados incompatíveis', () => {
  const dem = parseElevation({
    size: 2,
    bbox: [0, 0, 1, 1],
    values: [0, 10, 20, 30],
    originAltitude: 0,
    source: 'fixture'
  })
  expect(sampleElevation(dem, 0.5, 0.5)).toBe(15)
  expect(sampleElevation(dem, 0, 0)).toBe(0)
  expect(() => parseElevation({ ...dem, values: [0, NaN, 2, 3] })).toThrow()
  const geo = parseGeography({
    schema: 1,
    origin: [0.5, 0.5],
    bbox: [0, 0, 1, 1],
    capturedAt: 'fixture',
    source: 'fixture',
    license: 'ODbL-1.0',
    features: []
  })
  expect(() => createLabData(geo, { ...dem, bbox: [0, 0, 2, 2] })).toThrow(
    'incompatíveis'
  )
  expect(() =>
    parseGeography({ ...geo, features: [{ id: 'invalid' }] })
  ).toThrow()
})
test('snapshot real mantém Praça XV, Palácio, árvores, monumentos e estabelecimentos sem contatos/contribuidores', async () => {
  const geography = parseGeography(
    JSON.parse(
      await readFile(resolve('public/data/graphics-lab/praca-xv.json'), 'utf8')
    )
  )
  const elevation = parseElevation(
    JSON.parse(
      await readFile(resolve('public/data/graphics-lab/terrain.json'), 'utf8')
    )
  )
  const data = createLabData(geography, elevation)
  expect(
    geography.features.find((f) => f.id === 'way/130549883')?.tags.name
  ).toBe('Praça XV de Novembro')
  const palace = geography.features.find((f) => f.id === 'way/150819853')
  expect(buildingHeight(palace?.tags ?? {})).toMatchObject({
    meters: 10,
    source: 'height OSM (não verificada)'
  })
  expect(
    geography.features.some((f) => f.tags.shop && f.geometry.type === 'Point')
  ).toBe(true)
  expect(
    geography.features.some(
      (f) => f.id === 'node/5711754286' && f.tags.name === 'Velha Figueira'
    )
  ).toBe(true)
  expect(
    geography.features.some(
      (f) => f.id === 'node/6310957846' && f.tags.name === 'Victor Meirelles'
    )
  ).toBe(true)
  expect(
    geography.features.every((f) =>
      Object.keys(f.tags).every(
        (key) => !key.startsWith('contact:') && key !== 'user' && key !== 'uid'
      )
    )
  ).toBe(true)
  expect(Math.abs(data.ground(0, 0))).toBeLessThan(0.3) // Resampling the grid can differ slightly from the source origin pixel.
  expect(buildingHeight({ 'building:levels': '3' }).meters).toBe(9)
  expect(buildingHeight({ building: 'yes' }).source).toContain('ausente')
})
