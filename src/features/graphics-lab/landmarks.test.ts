import { readFile } from 'node:fs/promises'
import { Box3, Mesh } from 'three'
import { expect, test } from 'vitest'
import { disposeCharacter } from '../../shared/avatarAsset'
import {
  createLabData,
  localPoints,
  parseElevation,
  parseGeography
} from './geography'
import { createWorld } from './world'
import { facadeFrame, LANDMARK_IDS } from './landmarks'
import { blocked, insideRing, moveWithCollisions } from './physics'
import { REFERENCE_VIEWS, referenceView } from './referenceViews'

async function fixture() {
  return createLabData(
    parseGeography(
      JSON.parse(
        await readFile('public/data/graphics-lab/praca-xv.json', 'utf8')
      )
    ),
    parseElevation(
      JSON.parse(
        await readFile('public/data/graphics-lab/terrain.json', 'utf8')
      )
    )
  )
}
test(
  'marcos mantêm footprints/âncoras reais, alturas identificadas e batches limitados',
  { timeout: 15000 },
  async () => {
    const data = await fixture(),
      original = JSON.stringify(data.geography),
      world = createWorld(data)
    try {
      expect(world.landmarkRoots.size).toBe(3)
      for (const id of [LANDMARK_IDS.cathedral, LANDMARK_IDS.palace]) {
        const entity = data.geography.features.find((f) => f.id === id)
        if (entity?.geometry.type !== 'Polygon')
          throw new Error('Missing landmark polygon')
        const rings = entity.geometry.coordinates.map((ring) =>
            localPoints(data, ring)
          ),
          root = world.landmarkRoots.get(id)!
        const collider = world.colliders.find((c) => c.id === id)
        expect(collider?.type === 'polygon' && collider.rings).toEqual(rings)
        const geographic = data.coordinates.toLocal(root.userData.geo)
        expect(geographic.x).toBeCloseTo(root.position.x, 6)
        expect(geographic.z).toBeCloseTo(root.position.z, 6)
        const extent = new Box3().setFromObject(root)
        if (id === LANDMARK_IDS.palace) {
          expect(extent.max.y - root.position.y).toBeGreaterThan(9.5)
          expect(extent.max.y - root.position.y).toBeLessThan(10.3)
          expect(root.userData.heightSource).toContain('height OSM')
        } else {
          expect(extent.max.y - root.position.y).toBeGreaterThan(26)
          expect(extent.max.y - root.position.y).toBeLessThan(27)
          expect(root.userData.heightSource).toContain('estimativa')
        }
        let draws = 0
        root.traverse((object) => {
          if (!(object instanceof Mesh)) return
          draws++
          expect(
            [...object.geometry.attributes.position.array].every(
              Number.isFinite
            )
          ).toBe(true)
        })
        expect(draws).toBeLessThan(10)
        expect(world.places.some((place) => place.id === id)).toBe(true)
      }
      expect(JSON.stringify(data.geography)).toBe(original)
    } finally {
      disposeCharacter(world.root, Object.values(world.materials).flat())
    }
  }
)
test('orientação da fachada segue borda OSM e normal aponta para fora', async () => {
  const data = await fixture(),
    entity = data.geography.features.find(
      (f) => f.id === LANDMARK_IDS.cathedral
    )!
  if (entity.geometry.type !== 'Polygon') throw new Error('Missing polygon')
  const ring = localPoints(data, entity.geometry.coordinates[0]),
    f = facadeFrame(ring, 0, 1)
  expect(
    insideRing(
      { x: f.x + Math.sin(f.yaw) * 0.2, z: f.z + Math.cos(f.yaw) * 0.2 },
      ring
    )
  ).toBe(false)
  expect(
    insideRing(
      { x: f.x - Math.sin(f.yaw) * 0.2, z: f.z - Math.cos(f.yaw) * 0.2 },
      ring
    )
  ).toBe(true)
  expect(f.width).toBeGreaterThan(23)
  expect(f.width).toBeLessThan(24)
})
test('Figueira preserva ponto geográfico e impede atravessar raízes/cerca e apoios', async () => {
  const data = await fixture(),
    world = createWorld(data)
  try {
    const entity = data.geography.features.find(
      (f) => f.id === LANDMARK_IDS.figueira
    )!
    if (entity.geometry.type !== 'Point') throw new Error('Missing tree')
    const point = localPoints(data, [entity.geometry.coordinates])[0],
      root = world.landmarkRoots.get(entity.id)!
    expect(root.position.x).toBeCloseTo(point.x, 8)
    expect(root.position.z).toBeCloseTo(point.z, 8)
    const result = moveWithCollisions(
      { x: point.x + 5, z: point.z },
      -5,
      0,
      world.colliders,
      world.playable
    )
    expect(result.collision).toBe(entity.id)
    expect(result.point.x).toBeGreaterThan(point.x + 3.9)
    const supports = world.colliders.filter((c) =>
      c.id.startsWith('art/figueira/support/')
    )
    expect(supports).toHaveLength(9)
    for (const support of supports)
      if (support.type === 'circle')
        expect(blocked(support.center, support)).toBe(true)
  } finally {
    disposeCharacter(world.root, Object.values(world.materials).flat())
  }
})
test('pontos comparativos não nascem em obstáculos e parâmetro inválido usa início', async () => {
  const world = createWorld(await fixture())
  try {
    for (const view of Object.values(REFERENCE_VIEWS)) {
      expect(
        world.colliders.filter((collider) => blocked(view, collider))
      ).toEqual([])
      expect(view.x).toBeGreaterThan(world.playable.minX)
      expect(view.z).toBeGreaterThan(world.playable.minZ)
    }
    expect(referenceView('constructor')).toBe(REFERENCE_VIEWS.plaza)
    expect(referenceView('invalid')).toBe(REFERENCE_VIEWS.plaza)
  } finally {
    disposeCharacter(world.root, Object.values(world.materials).flat())
  }
})
