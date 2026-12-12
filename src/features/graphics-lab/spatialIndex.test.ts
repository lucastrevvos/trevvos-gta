import { expect, test } from 'vitest'
import { StaticSpatialIndex } from './spatialIndex'
import type { Bounds } from './geography'
import { moveWithCollisions, PLAYER_RADIUS, type Collider } from './physics'

const overlaps = (a: Bounds, b: Bounds) =>
  a.minX <= b.maxX && a.maxX >= b.minX && a.minZ <= b.maxZ && a.maxZ >= b.minZ
const rectangle = (
  minX: number,
  minZ: number,
  maxX = minX + 1,
  maxZ = minZ + 1
) => ({ minX, minZ, maxX, maxZ })
test('TDD #32: fronteiras inclusivas, negativos, deduplicação por entrada e ordem exaustiva', () => {
  const items = [
    rectangle(-16, -16, 0, 0),
    rectangle(0, 0, 16, 16),
    rectangle(16, 0, 32, 16),
    rectangle(100, 100)
  ]
  items.push(items[1])
  const index = new StaticSpatialIndex(items, (box) => box)
  for (const query of [
    rectangle(0, 0, 0, 0),
    rectangle(16, 0, 16, 16),
    rectangle(-18, -18, -17, -17),
    rectangle(15.9, -1, 16.1, 1)
  ])
    expect(index.query(query)).toEqual(
      items.filter((item) => overlaps(item, query))
    )
})
test('TDD #32: itens enormes e consulta enorme não explodem a grade nem perdem resultados', () => {
  const items = [
    rectangle(-1e6, -1e6, 1e6, 1e6),
    rectangle(25, 25),
    rectangle(-50, -50)
  ]
  const index = new StaticSpatialIndex(items, (box) => box)
  expect(index.query(rectangle(0, 0))).toEqual([items[0]])
  expect(index.query(rectangle(-1e9, -1e9, 1e9, 1e9))).toEqual(items)
})
test('TDD #32: rejeita configuração/bounds inválidos sem loops não limitados', () => {
  expect(() => new StaticSpatialIndex([], (box) => box, 0)).toThrow()
  expect(
    () => new StaticSpatialIndex([rectangle(NaN, 0)], (box) => box)
  ).toThrow()
  expect(() =>
    new StaticSpatialIndex([], (box) => box).query(rectangle(2, 2, 1, 1))
  ).toThrow()
})
test('coordenadas finitas extremas usam fallback limitado em vez de overflow da célula', () => {
  const items = [rectangle(1e200, 1e200), rectangle(-10, -10)]
  const index = new StaticSpatialIndex(items, (box) => box, 1e-200)
  expect(index.query(items[0])).toEqual([items[0]])
})

test('200 sweeps longos indexados preservam exatamente normais, contatos e recuos', () => {
  let seed = 32
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 2 ** 32
  }
  const colliders: Collider[] = Array.from({ length: 120 }, (_, i) => {
    const angle = i * 2.4,
      radius = 4 + random() * 75
    return {
      id: `circle/${i}`,
      type: 'circle',
      center: { x: Math.sin(angle) * radius, z: Math.cos(angle) * radius },
      radius: 0.05 + random()
    }
  })
  const index = new StaticSpatialIndex(colliders, (c) =>
    c.type === 'circle'
      ? rectangle(
          c.center.x - c.radius,
          c.center.z - c.radius,
          c.center.x + c.radius,
          c.center.z + c.radius
        )
      : rectangle(0, 0)
  )
  for (let i = 0; i < 200; i++) {
    const dx = random() * 150 - 75,
      dz = random() * 150 - 75,
      bounds = rectangle(-90, -90, 90, 90)
    expect(moveWithCollisions({ x: 0, z: 0 }, dx, dz, index, bounds)).toEqual(
      moveWithCollisions({ x: 0, z: 0 }, dx, dz, colliders, bounds)
    )
  }
})
test('TDD #32: equivalência de 1000 consultas aleatórias e redução de candidatos', () => {
  let seed = 32
  const random = () => {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 2 ** 32
  }
  const items = Array.from({ length: 600 }, () => {
    const x = random() * 500 - 250,
      z = random() * 500 - 250
    return rectangle(x, z, x + random() * 40, z + random() * 40)
  })
  const index = new StaticSpatialIndex(items, (box) => box)
  let candidates = 0
  for (let i = 0; i < 1000; i++) {
    const x = random() * 600 - 300,
      z = random() * 600 - 300,
      query = rectangle(x, z, x + random() * 15, z + random() * 15)
    const result = index.query(query)
    expect(result).toEqual(items.filter((item) => overlaps(item, query)))
    candidates += result.length
  }
  expect(candidates / 1000).toBeLessThan(items.length * 0.1)
})

// These contracts are also run against the real world in world.test.ts.
test('TDD #32: broad phase refaz volume varrido após deslizamento e preserva contatos', () => {
  const colliders: Collider[] = [
    {
      id: 'diagonal',
      type: 'polygon',
      rings: [
        [
          { x: -5, z: 6 },
          { x: 6, z: -5 },
          { x: 6.1, z: -4.9 },
          { x: -4.9, z: 6.1 }
        ]
      ]
    },
    {
      id: 'pole-outside-original-sweep',
      type: 'circle',
      center: { x: 1.4, z: -1 },
      radius: 0.3
    },
    ...Array.from({ length: 100 }, (_, i) => ({
      id: `far${i}`,
      type: 'circle' as const,
      center: { x: 50 + i, z: 50 },
      radius: 0.2
    }))
  ]
  const index = new StaticSpatialIndex(colliders, (collider) =>
    collider.type === 'circle'
      ? rectangle(
          collider.center.x - collider.radius,
          collider.center.z - collider.radius,
          collider.center.x + collider.radius,
          collider.center.z + collider.radius
        )
      : {
          minX: Math.min(...collider.rings.flat().map((p) => p.x)),
          maxX: Math.max(...collider.rings.flat().map((p) => p.x)),
          minZ: Math.min(...collider.rings.flat().map((p) => p.z)),
          maxZ: Math.max(...collider.rings.flat().map((p) => p.z))
        }
  )
  const bounds = rectangle(-200, -200, 200, 200)
  const exhaustive = moveWithCollisions({ x: 0, z: 0 }, 4, 0, colliders, bounds)
  const queries: Bounds[] = []
  const source = {
    query: (box: Bounds) => {
      queries.push(box)
      return index.query(box)
    }
  }
  // ColliderSource is introduced only after this test fails against the old array-only implementation.
  expect(() =>
    moveWithCollisions({ x: 0, z: 0 }, 4, 0, source, bounds)
  ).not.toThrow()
  const result = moveWithCollisions({ x: 0, z: 0 }, 4, 0, source, bounds)
  expect(result).toEqual(exhaustive)
  expect(queries.length).toBeGreaterThan(1)
  expect(queries.some((query) => query.minZ < -PLAYER_RADIUS - 0.1)).toBe(true)
})
