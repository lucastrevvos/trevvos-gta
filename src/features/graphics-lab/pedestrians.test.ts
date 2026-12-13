import { expect, test } from 'vitest'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createLabData, parseGeography, parseElevation } from './geography'
import { createWorld } from './world'
import { disposeCharacter } from '../../shared/avatarAsset'
import { buildPedestrianGraph, pedestrianClear } from './pedestrianGraph'
import {
  createPedestrians,
  stepPedestrians,
  populationTarget,
  type PedestrianInput
} from './pedestrians'
import type { PedestrianGraph, PedestrianSupport } from './pedestrianGraph'

const support: PedestrianSupport = {
  collisions: [],
  ground: () => 0,
  bounds: { minX: -200, maxX: 200, minZ: -200, maxZ: 200 }
}
const nodes = Array.from({ length: 16 }, (_, i) => ({
  id: String(i),
  x: (i % 4) * 12 - 24,
  z: Math.floor(i / 4) * 12 - 24,
  source: 'public',
  label: i < 8 ? 'Praça' : 'Largo',
  estimated: true,
  links: [i - 4, i + 4, i - 1, i + 1]
    .filter(
      (j) =>
        j >= 0 &&
        j < 16 &&
        (Math.floor(j / 4) === Math.floor(i / 4) || j % 4 === i % 4)
    )
    .map(String)
}))
const graph: PedestrianGraph = {
  nodes,
  byId: new Map(nodes.map((n) => [n.id, n])),
  estimatedJoins: 0
}
const input: PedestrianInput = {
  player: { x: 0, z: 0, velocityX: 0, velocityZ: 0 },
  bicycle: { x: 1, z: 1 },
  riding: false,
  daylight: 1,
  rain: 0,
  profile: 'balanced',
  visible: () => false
}

test('parked bicycle uses its full 1.05 m envelope plus the pedestrian body', () => {
  const population = createPedestrians(9)
  run(population, 2)
  const agent = population.agents[0]
  Object.assign(agent, {
    x: 1.2,
    z: 0,
    route: ['10'],
    state: 'walking',
    leg: { x: 12, z: 0 },
    decisionAt: Infinity
  })
  population.agents = [agent]
  population.spawnAt = Infinity
  stepPedestrians(
    population,
    graph,
    support,
    {
      ...input,
      player: { ...input.player, x: 100, z: 100 },
      bicycle: { x: 0, z: 0 }
    },
    0.05
  )
  expect(agent.x).toBeGreaterThanOrEqual(1.2)
})
function run(
  state: ReturnType<typeof createPedestrians>,
  seconds: number,
  frame = input,
  world = support,
  route = graph
) {
  for (let i = 0; i < seconds * 20; i++)
    stepPedestrians(state, route, world, frame, 0.05)
}

test('replanning never invents a shortcut to a nearby unrelated path after losing its anchor', () => {
  const population = createPedestrians(9)
  run(population, 2)
  const agent = population.agents[0]
  Object.assign(agent, {
    x: 5,
    z: 5,
    anchor: 'unloaded-path',
    route: [],
    state: 'waiting',
    until: 0,
    decisionAt: 0
  })
  population.agents = [agent]
  population.spawnAt = Infinity
  stepPedestrians(
    population,
    graph,
    support,
    { ...input, player: { ...input.player, x: 100, z: 100 } },
    0.05
  )
  expect(agent.route).toEqual([])
  expect([agent.x, agent.z]).toEqual([5, 5])
})

test('congested bidirectional corridor yields to a passing bicycle without persistent overlap or player impulses', () => {
  const population = createPedestrians(7)
  run(population, 2)
  const prototype = population.agents[0]
  const endpoints = [
    {
      id: 'north',
      x: 0,
      z: -10,
      source: 'test-path',
      label: 'Público',
      estimated: true,
      deviation: 0.16,
      links: ['south']
    },
    {
      id: 'south',
      x: 0,
      z: 10,
      source: 'test-path',
      label: 'Público',
      estimated: true,
      deviation: 0.16,
      links: ['north']
    }
  ]
  const corridor = {
    nodes: endpoints,
    byId: new Map(endpoints.map((n) => [n.id, n])),
    estimatedJoins: 0
  }
  population.agents = Array.from({ length: 8 }, (_, i) => ({
    ...prototype,
    id: `crowd-${i}`,
    x: 0,
    z: i < 4 ? -2 - i * 1.5 : 2 + (i - 4) * 1.5,
    fade: 1,
    state: 'walking',
    anchor: i < 4 ? 'north' : 'south',
    leg: { x: 0, z: i < 4 ? -10 : 10 },
    route: [i < 4 ? 'south' : 'north'],
    decisionAt: Infinity
  }))
  population.spawnAt = Infinity
  for (let i = 0; i < 300; i++) {
    const player = { x: 0, z: -15 + i * 0.3, velocityX: 0, velocityZ: 6 }
    stepPedestrians(
      population,
      corridor,
      { ...support, bounds: { minX: -1, maxX: 1, minZ: -12, maxZ: 12 } },
      { ...input, player, riding: true },
      0.05
    )
    expect(player.z).toBe(-15 + i * 0.3)
    for (const a of population.agents)
      for (const b of population.agents)
        if (a !== b)
          expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.5)
  }
})

test('deterministic bounded population walks to destinations, pauses and limits planning', () => {
  const a = createPedestrians(17),
    b = createPedestrians(17)
  run(a, 30)
  run(b, 30)
  expect(a.agents).toEqual(b.agents)
  expect(a.agents.length).toBeGreaterThan(0)
  expect(a.agents.length).toBeLessThanOrEqual(16)
  expect(new Set(a.agents.map((n) => n.id)).size).toBe(a.agents.length)
  expect(a.agents.some((n) => n.distance > 2)).toBe(true)
  expect(a.plans).toBeLessThan(30 * 16 * 2)
  expect(new Set(a.agents.map((n) => n.height)).size).toBeGreaterThan(2)
})
test('spawn rejects unavailable support, suspension cannot teleport, disposal-by-disable fades and return does not duplicate IDs', () => {
  const a = createPedestrians(3),
    wall = {
      id: 'stream/closed',
      type: 'circle' as const,
      center: { x: 0, z: 0 },
      radius: 200
    }
  run(a, 2, input, { ...support, collisions: [wall] })
  expect(a.agents).toHaveLength(0)
  run(a, 4)
  const positions = a.agents.map((n) => [n.x, n.z])
  stepPedestrians(a, graph, support, input, 5)
  expect(a.agents.map((n) => [n.x, n.z])).toEqual(positions)
  a.enabled = false
  stepPedestrians(a, graph, support, input, 0.05)
  expect(a.agents.length).toBeGreaterThan(0)
  run(a, 2)
  expect(a.agents).toHaveLength(0)
  a.enabled = true
  run(a, 4)
  expect(new Set(a.agents.map((n) => n.id)).size).toBe(a.agents.length)
  run(a, 2, input, { ...support, collisions: [wall] })
  expect(a.agents).toHaveLength(0)
})
test('night/rain density decreases gradually while nearby visible people are protected', () => {
  const a = createPedestrians(4)
  run(a, 20)
  const before = a.agents.length
  const rain = { ...input, daylight: 0, rain: 1 }
  expect(populationTarget(a, rain)).toBeLessThan(populationTarget(a, input))
  stepPedestrians(a, graph, support, rain, 0.05)
  expect(a.agents.length).toBe(before)
  run(a, 5, { ...rain, visible: () => true })
  expect(a.agents.length).toBe(before)
  run(a, 25, { ...rain, player: { ...input.player, x: 70, z: 70 } })
  expect(a.agents.length).toBeLessThan(before)
})
test('local separation, yielding to foot/bicycle and closed routes never move the player or cross walls', () => {
  const a = createPedestrians(8)
  run(a, 15)
  const player = { ...input.player }
  const bike = { ...input, riding: true, player }
  run(a, 5, bike)
  expect(player).toEqual(input.player)
  for (const n of a.agents)
    for (const other of a.agents)
      if (n !== other && n.fade > 0.9 && other.fade > 0.9)
        expect(Math.hypot(n.x - other.x, n.z - other.z)).toBeGreaterThan(
          0.5
        )
  const x = a.agents[0].x
  const closed = {
    ...support,
    collisions: [
      {
        id: 'wall',
        type: 'circle' as const,
        center: { x, z: a.agents[0].z },
        radius: 3
      }
    ]
  }
  stepPedestrians(a, graph, closed, bike, 0.05)
  expect(a.agents[0].x).toBe(x)
})

test(
  'real Praça XV snapshot routes keep feet outside canonical footprints and furniture',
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
    const world = createWorld(data),
      support: PedestrianSupport = {
        collisions: world.collisionSource,
        ground: world.surface,
        bounds: world.playable
      }
    try {
      const graph = buildPedestrianGraph(data, support, { x: 0, z: 0 }),
        population = createPedestrians()
      expect(graph.nodes.length).toBeGreaterThan(100)
      expect(
        graph.destinations?.some((d) => d.id === 'way/130549883')
      ).toBe(true)
      for (let i = 0; i < 500; i++) {
        stepPedestrians(population, graph, support, input, 0.05)
        if (i % 20 === 0)
          for (const agent of population.agents)
            expect(pedestrianClear(agent, agent, support)).toBe(true)
      }
      expect(population.agents.length).toBeGreaterThan(4)
      expect(population.agents.some((a) => a.distance > 4)).toBe(true)
    } finally {
      disposeCharacter(world.root, Object.values(world.materials).flat())
    }
  }
)
