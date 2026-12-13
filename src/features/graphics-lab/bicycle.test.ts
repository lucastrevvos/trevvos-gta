import { expect, test } from 'vitest'
import {
  createBicycle,
  updateBicycle,
  stopBicycle,
  BICYCLE_CONFIG
} from './bicycle'
import { createPlayer } from './player'
import {
  createMobility,
  toggleTransport,
  updateMobility,
  pauseMobility
} from './mobility'
import { blocked, type Collider } from './physics'

const bounds = { minX: -200, maxX: 200, minZ: -200, maxZ: 200 }
const floor = () => 0
const world = {
  playable: bounds,
  collisionSource: { query: () => [] as Collider[] },
  surface: floor,
  slope: () => ({ x: 0, z: 0 })
}
test('focus loss clears vehicle impulse and deferred dismount without moving either mode', () => {
  const player = createPlayer(floor),
    m = createMobility({ x: 2, z: 0 }, floor)
  toggleTransport(m, player, world)
  for (let i = 0; i < 120; i++)
    updateMobility(
      m,
      player,
      { forward: 1, right: 1, run: false },
      0,
      1 / 120,
      world
    )
  toggleTransport(m, player, world)
  const before = { x: player.x, z: player.z }
  pauseMobility(m, player)
  expect(m.dismountRequested).toBe(false)
  expect(m.bicycle.speed).toBe(0)
  expect(m.bicycle.remainder).toBe(0)
  expect({ x: player.x, z: player.z }).toEqual(before)
})
test.each([10, 60, 144])(
  'bicycle acceleration, braking, metric distance and steering at %iHz',
  (hz) => {
    const bike = createBicycle({ x: 0, z: 0 }, floor)
    for (let i = 0; i < hz * 5; i++)
      updateBicycle(
        bike,
        { forward: 1, right: 0, run: false },
        1 / hz,
        world
      )
    expect(bike.speed).toBeCloseTo(BICYCLE_CONFIG.maxSpeed, 4)
    expect(bike.distance).toBeGreaterThan(15)
    expect(bike.wheelAngle).toBeCloseTo(
      bike.distance / BICYCLE_CONFIG.wheelRadius,
      5
    )
    const angle = bike.heading
    for (let i = 0; i < hz; i++)
      updateBicycle(
        bike,
        { forward: 1, right: 1, run: false },
        1 / hz,
        world
      )
    expect(bike.heading).toBeGreaterThan(angle + 0.2)
    expect(bike.lean).toBeLessThan(0)
    for (let i = 0; i < hz * 2; i++)
      updateBicycle(
        bike,
        { forward: -1, right: 0, run: false },
        1 / hz,
        world
      )
    expect(bike.speed).toBe(0)
    stopBicycle(bike)
    expect(bike.remainder).toBe(0)
  }
)
test('conservative bicycle envelope stops at thin walls and unavailable region guards at low cadence', () => {
  const wall: Collider = {
    id: 'stream/1:0',
    type: 'polygon',
    rings: [
      [
        { x: -10, z: -5 },
        { x: 10, z: -5 },
        { x: 10, z: -5.02 },
        { x: -10, z: -5.02 }
      ]
    ]
  }
  const bike = createBicycle({ x: 0, z: 0 }, floor)
  for (let i = 0; i < 100; i++)
    updateBicycle(bike, { forward: 1, right: 0, run: false }, 0.1, {
      ...world,
      collisionSource: { query: () => [wall] }
    })
  expect(bike.z).toBeGreaterThanOrEqual(-5 + BICYCLE_CONFIG.radius - 0.001)
  expect(blocked(bike, wall, BICYCLE_CONFIG.radius - 0.001)).toBe(false)
  expect(bike.collision).toBe(wall.id)
  const contact = bike.z
  for (let i = 0; i < 20; i++)
    updateBicycle(bike, { forward: -1, right: 0, run: true }, 0.1, {
      ...world,
      collisionSource: { query: () => [wall] }
    })
  expect(bike.z).toBeGreaterThan(contact + 1)
  expect(bike.speed).toBeLessThanOrEqual(0.801)
  expect(bike.driveSpeed).toBeLessThan(0)
  updateBicycle(bike, { forward: -1, right: 0, run: false }, 0.2, world)
  expect(bike.driveSpeed).toBe(0)
  const before = bike.distance
  updateBicycle(bike, { forward: 1, right: 0, run: false }, 2, world)
  expect(bike.distance).toBe(before)
  expect(bike.speed).toBe(0)
})
test('terrain contact respects ramps, steps and configurable speed', () => {
  const ramp = {
    ...world,
    surface: (_x: number, z: number) => -z * 0.1,
    slope: () => ({ x: 0, z: -0.1 })
  }
  const bike = createBicycle({ x: 0, z: 0 }, ramp.surface)
  for (let i = 0; i < 600; i++)
    updateBicycle(
      bike,
      { forward: 1, right: 0, run: false },
      1 / 120,
      ramp,
      { ...BICYCLE_CONFIG, maxSpeed: 5 }
    )
  expect(bike.y).toBeCloseTo(-bike.z * 0.1 + 0.03, 3)
  expect(bike.speed).toBeLessThanOrEqual(5.001)
  const step = {
    ...world,
    surface: (_x: number, z: number) => (z < -2 ? 1 : 0)
  }
  const stopped = createBicycle({ x: 0, z: 0 }, step.surface)
  for (let i = 0; i < 600; i++)
    updateBicycle(
      stopped,
      { forward: 1, right: 0, run: false },
      1 / 120,
      step
    )
  expect(stopped.z).toBeGreaterThan(-2)
  expect(stopped.groundBlock).toBe('step')
})
test('mount is nearby and clear; moving dismount brakes, finds safe support, and leaves bicycle parked', () => {
  const player = createPlayer(floor),
    mobility = createMobility({ x: 2, z: 0 }, floor)
  player.x = -10
  expect(toggleTransport(mobility, player, world)).toBe(false)
  player.x = 0
  expect(toggleTransport(mobility, player, world)).toBe(true)
  expect(mobility.mode).toBe('bicycle')
  for (let i = 0; i < 240; i++)
    updateMobility(
      mobility,
      player,
      { forward: 1, right: 0, run: false },
      0,
      1 / 120,
      world
    )
  expect(toggleTransport(mobility, player, world)).toBe(true)
  expect(mobility.mode).toBe('bicycle')
  expect(mobility.dismountRequested).toBe(true)
  for (let i = 0; i < 240; i++)
    updateMobility(
      mobility,
      player,
      { forward: 0, right: 0, run: false },
      0,
      1 / 120,
      world
    )
  expect(mobility.mode).toBe('foot')
  const parked = { x: mobility.bicycle.x, z: mobility.bicycle.z }
  for (let i = 0; i < 60; i++)
    updateMobility(
      mobility,
      player,
      { forward: 1, right: 0, run: false },
      0,
      1 / 60,
      world
    )
  expect({ x: mobility.bicycle.x, z: mobility.bicycle.z }).toEqual(parked)
  expect(player.speed).toBeCloseTo(1.5, 3)
})
test('blocked or unsupported mount/dismount never relocates the player', () => {
  const player = createPlayer(floor),
    m = createMobility({ x: 2, z: 0 }, floor)
  const obstacle: Collider = {
    id: 'wall',
    type: 'circle',
    center: { x: 1, z: 0 },
    radius: 0.3
  }
  expect(
    toggleTransport(m, player, {
      ...world,
      collisionSource: { query: () => [obstacle] }
    })
  ).toBe(false)
  expect(player.x).toBe(0)
  expect(toggleTransport(m, player, world)).toBe(true)
  const surrounded = {
    ...world,
    collisionSource: {
      query: () => [
        {
          id: 'solid',
          type: 'circle' as const,
          center: { x: 2, z: 0 },
          radius: 4
        }
      ]
    }
  }
  expect(toggleTransport(m, player, surrounded)).toBe(false)
  expect(m.mode).toBe('bicycle')
  expect(player.x).toBe(2)
})
test('dismount requested in the air waits for support rather than relocating to the ground', () => {
  const p = createPlayer(floor),
    m = createMobility({ x: 2, z: 0 }, floor)
  toggleTransport(m, p, world)
  m.bicycle.y = 2
  m.bicycle.grounded = false
  p.y = 2
  toggleTransport(m, p, world)
  updateMobility(
    m,
    p,
    { forward: 0, right: 0, run: false },
    0,
    1 / 120,
    world
  )
  expect(m.mode).toBe('bicycle')
  expect(p.y).toBeGreaterThan(1.9)
  for (let i = 0; i < 160; i++)
    updateMobility(
      m,
      p,
      { forward: 0, right: 0, run: false },
      0,
      1 / 120,
      world
    )
  expect(m.mode).toBe('foot')
  expect(p.grounded).toBe(true)
})
