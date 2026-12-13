import { expect, test } from 'vitest'
import { createLabData } from './geography'
import {
  buildPedestrianGraph,
  pedestrianRoute,
  pedestrianClear,
  type PedestrianSupport
} from './pedestrianGraph'
import type { GeoEntity } from './geography'

const point = (x: number, z: number): [number, number] => [
  -48.54975 + x / 98740,
  -27.5975 - z / 110800
]
function fixture(features: GeoEntity[]) {
  return createLabData(
    {
      schema: 1,
      origin: [-48.54975, -27.5975],
      bbox: [-48.56, -27.61, -48.54, -27.59],
      capturedAt: '',
      source: 'test',
      license: 'ODbL-1.0',
      features
    },
    {
      size: 2,
      bbox: [-48.56, -27.61, -48.54, -27.59],
      values: [0, 0, 0, 0],
      originAltitude: 0,
      source: 'test'
    }
  )
}
const support: PedestrianSupport = {
  collisions: [],
  bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 },
  ground: () => 0
}
const path: GeoEntity = {
  id: 'way/1',
  version: 1,
  tags: { highway: 'footway', name: 'Calçada' },
  geometry: {
    type: 'LineString',
    coordinates: [point(-20, 0), point(20, 0)]
  }
}

test('mapped pedestrian lines form deterministic routes; vehicle roads and private paths do not', () => {
  const road: GeoEntity = {
    ...path,
    id: 'road',
    tags: { highway: 'residential' },
    geometry: {
      type: 'LineString',
      coordinates: [point(0, -20), point(0, 20)]
    }
  }
  const graph = buildPedestrianGraph(
    fixture([
      path,
      road,
      {
        ...path,
        id: 'private',
        tags: { highway: 'footway', access: 'private' }
      }
    ]),
    support,
    { x: 0, z: 0 }
  )
  expect(graph.nodes.length).toBeGreaterThan(4)
  expect(
    graph.nodes.every((n) => n.source === path.id && !n.estimated)
  ).toBe(true)
  expect(
    pedestrianRoute(graph, graph.nodes[0].id, graph.nodes.at(-1)!.id).length
  ).toBeGreaterThan(2)
  expect(
    buildPedestrianGraph(fixture([path]), support, { x: 0, z: 0 })
  ).toEqual(graph)
})
test('thin walls, absent regions, steep support and bounds cut navigation instead of tunnelling', () => {
  const wall = {
    id: 'stream/test',
    type: 'polygon' as const,
    rings: [
      [
        { x: -0.1, z: -100 },
        { x: 0.1, z: -100 },
        { x: 0.1, z: 100 },
        { x: -0.1, z: 100 }
      ]
    ]
  }
  const closed = { ...support, collisions: [wall] }
  expect(pedestrianClear({ x: -10, z: 0 }, { x: 10, z: 0 }, closed)).toBe(
    false
  )
  const graph = buildPedestrianGraph(fixture([path]), closed, {
    x: 0,
    z: 0
  })
  expect(
    pedestrianRoute(graph, graph.nodes[0].id, graph.nodes.at(-1)!.id)
  ).toEqual([])
  expect(
    pedestrianClear(
      { x: 0, z: 0 },
      { x: 2, z: 0 },
      { ...support, ground: (x) => x }
    )
  ).toBe(false)
  expect(pedestrianClear({ x: 99, z: 0 }, { x: 101, z: 0 }, support)).toBe(
    false
  )
})
test('public paved area grid and short joins are explicit gameplay estimates and exclude buildings', () => {
  const area: GeoEntity = {
    id: 'square',
    version: 1,
    tags: { highway: 'pedestrian', area: 'yes' },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          point(-20, -20),
          point(20, -20),
          point(20, 20),
          point(-20, 20),
          point(-20, -20)
        ]
      ]
    }
  }
  const graph = buildPedestrianGraph(fixture([area]), support, {
    x: 0,
    z: 0
  })
  expect(graph.nodes.length).toBeGreaterThan(10)
  expect(
    graph.nodes.every((n) => n.estimated && n.source === 'square')
  ).toBe(true)
  expect(pedestrianRoute(graph, 'missing', 'other')).toEqual([])
})
