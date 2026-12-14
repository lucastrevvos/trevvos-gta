import { expect, test } from 'vitest'
import { BufferGeometry, Float32BufferAttribute } from 'three'
import { unavailableColliders } from './streamedWorld'
import { regionBounds } from './streaming'
import { moveWithCollisions } from './physics'
import { createPlayer, updatePlayer } from './player'
import { createBicycle, updateBicycle } from './bicycle'
import { createMobility, updateMobility, toggleTransport } from './mobility'
import {
  clipCoastalGeometry,
  coastalColliders,
  cutAccessCrossings,
  onLand,
  parseCoastalMask,
  type CoastalMask
} from './coast'
const mask: CoastalMask = {
  land: [
    [
      [
        [0, -10],
        [10, -10],
        [10, 10],
        [0, 10],
        [0, -10]
      ]
    ]
  ],
  water: [
    [
      [
        [-10, -10],
        [0, -10],
        [0, 10],
        [-10, 10],
        [-10, -10]
      ]
    ]
  ],
  unknown: []
}

test('untrusted crossing metadata cannot bypass an access guard', () => {
  for (const crossings of [
    null,
    [{}],
    [{ node: '1', restricted: 'way/2', polygon: [[[0, 0]]] }]
  ])
    expect(() => parseCoastalMask({ ...mask, crossings })).toThrow()
  expect(parseCoastalMask(mask)).toBe(mask)
})

test('parked bicycle loses support on unload and recovers in place without becoming mountable in a gap', () => {
  let available = true
  const w = {
      surface: (x: number) => (x === 2 && !available ? NaN : 0),
      slope: () => ({ x: 0, z: 0 }),
      playable: { minX: -20, maxX: 20, minZ: -20, maxZ: 20 },
      collisionSource: { query: () => [] }
    },
    p = createPlayer(() => 0),
    m = createMobility({ x: 2, z: 0 }, () => 0),
    idle = { forward: 0, right: 0, run: false }
  available = false
  updateMobility(m, p, idle, 0, 1 / 60, w)
  expect(m.bicycle.grounded).toBe(false)
  expect(toggleTransport(m, p, w)).toBe(false)
  available = true
  updateMobility(m, p, idle, 0, 1 / 60, w)
  expect(m.bicycle.grounded).toBe(true)
  expect([m.bicycle.x, m.bicycle.y, m.bicycle.z]).toEqual([2, 0.03, 0])
})
test('a mapped crossing opens only its corridor through a restricted cycleway', () => {
  const restricted = [
      {
        id: 'access/way/cycle/0',
        type: 'polygon' as const,
        rings: [
          [
            { x: -10, z: -1.25 },
            { x: 10, z: -1.25 },
            { x: 10, z: 1.25 },
            { x: -10, z: 1.25 }
          ]
        ]
      }
    ],
    source = cutAccessCrossings(restricted, [
      {
        restricted: 'way/cycle',
        polygon: [
          [
            [-1, -4],
            [1, -4],
            [1, 4],
            [-1, 4],
            [-1, -4]
          ]
        ],
        node: 'shared-osm-node'
      }
    ]),
    bounds = { minX: -20, maxX: 20, minZ: -20, maxZ: 20 }
  expect(
    moveWithCollisions({ x: 0, z: 4 }, 0, -8, source, bounds).point.z
  ).toBeCloseTo(-4)
  expect(
    moveWithCollisions({ x: 4, z: 4 }, 0, -8, source, bounds).point.z
  ).toBeGreaterThan(1.5)
})
test('coastal clipping preserves metric vertices, draped heights and UVs; never emits land in water', () => {
  const g = new BufferGeometry().setAttribute(
    'position',
    new Float32BufferAttribute([-2, 2, -2, 2, 6, -2, 2, 6, 2], 3)
  )
  g.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1], 2))
  const clipped = clipCoastalGeometry(g, mask)
  for (let i = 0; i < clipped.attributes.position.count; i++) {
    const a = clipped.attributes.position
    expect(a.getX(i)).toBeGreaterThanOrEqual(0)
    expect(a.getY(i)).toBeCloseTo(a.getX(i) + 4, 5)
  }
  expect(clipped.attributes.uv.count).toBe(
    clipped.attributes.position.count
  )
  expect(onLand(mask, { x: 2, z: 0 })).toBe(true)
  expect(onLand(mask, { x: -2, z: 0 })).toBe(false)
  expect(coastalColliders(mask).length).toBe(1)
  clipped.dispose()
})
test.each([10, 30, 60, 144])(
  'sparse catalog holes and missing external support block the full swept body at %iHz',
  (hz) => {
    const specs = ['0:0', '2:0'].map((id, i) => ({
        id,
        bounds: regionBounds(i * 2, 0),
        bytes: 1,
        dependencies: []
      })),
      query = {
        query: (b: Parameters<typeof unavailableColliders>[2]) =>
          unavailableColliders(specs, () => true, b)
      }
    let p = { x: 125, z: 0 }
    for (let i = 0; i < hz; i++)
      p = moveWithCollisions(
        p,
        40 / hz,
        0,
        query,
        { minX: -128, maxX: 640, minZ: -128, maxZ: 128 },
        1.05
      ).point
    expect(p.x).toBeLessThan(127)
    let wet = { x: 2, z: 0 }
    for (let i = 0; i < hz; i++)
      wet = moveWithCollisions(
        wet,
        -40 / hz,
        1 / hz,
        coastalColliders(mask),
        { minX: -10, maxX: 10, minZ: -10, maxZ: 10 },
        1.05
      ).point
    expect(wet.x).toBeGreaterThanOrEqual(1.049)
    expect(wet.z).toBeGreaterThan(0.9)
    expect(
      unavailableColliders(specs, () => true, {
        minX: 10000,
        maxX: 10001,
        minZ: 0,
        maxZ: 1
      }).length
    ).toBeGreaterThan(0)
  }
)
test('lost support never introduces NaN motion, gravity into void or a mountable unready bike', () => {
  const p = createPlayer(() => 0),
    bike = createBicycle({ x: 0, z: 0 }, () => NaN),
    b = { minX: -128, maxX: 128, minZ: -128, maxZ: 128 }
  updatePlayer(
    p,
    { forward: 1, right: 0, run: true },
    0,
    0.1,
    [],
    b,
    () => NaN
  )
  expect([p.x, p.y, p.z, p.speed]).toEqual([0, 0.03, 0, 0])
  expect(p.collision).toBe('stream/unsupported')
  expect(bike.grounded).toBe(false)
  updateBicycle(bike, { forward: 1, right: 0, run: false }, 0.1, {
    playable: b,
    collisionSource: { query: () => [] },
    surface: () => NaN,
    slope: () => ({ x: 0, z: 0 })
  })
  expect([bike.x, bike.y, bike.z, bike.speed].every(Number.isFinite)).toBe(
    true
  )
  expect(bike.distance).toBe(0)
})
