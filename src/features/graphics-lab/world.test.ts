import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import {
  BoxGeometry,
  InstancedMesh,
  Line,
  Mesh,
  MeshStandardMaterial
} from 'three'
import { expect, test, vi } from 'vitest'
import { disposeCharacter } from '../../shared/avatarAsset'
import { createLabData, parseGeography, parseElevation } from './geography'
import { createWorld } from './world'
test('mundo usa footprints reais, mantém solo e permite substituir visual sem perder âncora', async () => {
  const data = createLabData(
    parseGeography(
      JSON.parse(
        await readFile(
          resolve('public/data/graphics-lab/praca-xv.json'),
          'utf8'
        )
      )
    ),
    parseElevation(
      JSON.parse(
        await readFile(resolve('public/data/graphics-lab/terrain.json'), 'utf8')
      )
    )
  )
  const world = createWorld(data)
  expect(world.summary.buildings).toBeGreaterThan(100)
  expect(world.summary.trees).toBeGreaterThan(20)
  expect(world.summary.artisticFurniture).toBeGreaterThan(0)
  expect(world.colliders.some((c) => c.id === 'way/150819853')).toBe(true)
  const palace = world.entityRoots.get('way/150819853')
  expect(palace).toBeDefined()
  expect(palace?.userData.levels).toBe(2)
  const before = palace?.position.clone(),
    geo = palace?.userData.geo
  const replacement = new Mesh(
    new BoxGeometry(2, 2, 2),
    new MeshStandardMaterial()
  )
  expect(world.replaceBuildingVisual('way/150819853', replacement)).toBe(true)
  expect(palace?.position).toEqual(before)
  expect(palace?.userData.geo).toEqual(geo)
  expect(palace?.children).toContain(replacement)
  expect(world.surface(0, 0)).toBeGreaterThanOrEqual(data.ground(0, 0))
  const instances = world.root.children.find(
    (object) => object instanceof InstancedMesh
  )
  const edge = world.root.children.find((object) => object instanceof Line)
  expect(instances).toBeInstanceOf(InstancedMesh)
  expect(edge).toBeInstanceOf(Line)
  const releaseInstances =
    instances instanceof InstancedMesh ? vi.spyOn(instances, 'dispose') : null
  const releaseEdge =
    edge instanceof Line ? vi.spyOn(edge.geometry, 'dispose') : null
  disposeCharacter(world.root, Object.values(world.materials).flat())
  expect(releaseInstances).toHaveBeenCalledOnce()
  expect(releaseEdge).toHaveBeenCalledOnce()
  expect(world.root.children).toHaveLength(0)
})
