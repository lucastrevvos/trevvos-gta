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
import { createPlayer, updatePlayer } from './player'
import { blocked } from './physics'
test(
  'mundo usa footprints reais, mantém solo e permite substituir visual sem perder âncora',
  { timeout: 15000 },
  async () => {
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
          await readFile(
            resolve('public/data/graphics-lab/terrain.json'),
            'utf8'
          )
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
  }
)

test(
  'trajetos no snapshot real preservam apoio, coordenadas e colisões em 10/60 Hz',
  { timeout: 15000 },
  async () => {
    const data = createLabData(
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
    const world = createWorld(data)
    const original = JSON.stringify(data.elevation)
    try {
      for (const input of [
        { forward: 1, right: 0, run: true },
        { forward: 0, right: 1, run: false }
      ]) {
        const results = [10, 60].map((hz) => {
          const state = createPlayer(world.surface)
          for (let i = 0; i < 8 * hz; i++) {
            updatePlayer(
              state,
              input,
              0,
              1 / hz,
              world.colliders,
              world.playable,
              world.surface,
              world.slope
            )
            expect(state.y).toBeGreaterThanOrEqual(
              world.surface(state.x, state.z) + 0.03 - 1e-8
            )
            if (state.grounded)
              expect(state.y).toBeCloseTo(
                world.surface(state.x, state.z) + 0.03,
                6
              )
            expect(state.speed).toBeLessThanOrEqual(4.501)
            expect(
              world.colliders.every(
                (collider) => !blocked(state, collider, 0.3199)
              )
            ).toBe(true)
          }
          const geo = data.coordinates.toGeo(state)
          const back = data.coordinates.toLocal(geo)
          expect(back.x).toBeCloseTo(state.x, 6)
          expect(back.z).toBeCloseTo(state.z, 6)
          return state
        })
        expect(results[0].x).toBeCloseTo(results[1].x, 5)
        expect(results[0].z).toBeCloseTo(results[1].z, 5)
      }
      expect(JSON.stringify(data.elevation)).toBe(original)
    } finally {
      disposeCharacter(world.root, Object.values(world.materials).flat())
    }
  }
)

test(
  'índices equivalem à superfície e sweep exaustivos no recorte real, inclusive fronteiras',
  { timeout: 15000 },
  async () => {
    const data = createLabData(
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
    const indexed = createWorld(data),
      reference = createWorld(data, false)
    try {
      for (let x = data.bounds.minX; x <= data.bounds.maxX; x += 7.3)
        for (let z = data.bounds.minZ; z <= data.bounds.maxZ; z += 7.7)
          expect(indexed.surface(x, z)).toBe(reference.surface(x, z))
      for (const hz of [10, 60, 144]) {
        const a = createPlayer(indexed.surface),
          b = createPlayer(reference.surface)
        for (let i = 0; i < 3 * hz; i++) {
          const input = { forward: 1, right: i > hz ? 1 : 0, run: true }
          updatePlayer(
            a,
            input,
            0,
            1 / hz,
            indexed.collisionSource,
            indexed.playable,
            indexed.surface,
            indexed.slope
          )
          updatePlayer(
            b,
            input,
            0,
            1 / hz,
            reference.colliders,
            reference.playable,
            reference.surface,
            reference.slope
          )
          expect(a).toEqual(b)
        }
      }
      const before = indexed.queryStats().collisions
      const a = createPlayer(indexed.surface)
      for (let i = 0; i < 120; i++)
        updatePlayer(
          a,
          { forward: 0, right: 1, run: true },
          0,
          1 / 60,
          indexed.collisionSource,
          indexed.playable,
          indexed.surface,
          indexed.slope
        )
      expect(indexed.queryStats().collisions - before).toBeLessThan(
        120 * 2 * indexed.colliders.length * 0.1
      )
    } finally {
      for (const world of [indexed, reference])
        disposeCharacter(world.root, Object.values(world.materials).flat())
    }
  }
)
