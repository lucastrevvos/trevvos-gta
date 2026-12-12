import { expect, test } from 'vitest'
import { blocked, moveWithCollisions, type Collider } from './physics'
import { createPlayer, updatePlayer, stopPlayer } from './player'

const bounds = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 },
  ground = (x: number, z: number) => x * 0.1 + z * 0.05
test('WASD relativo à câmera, caminhada/corrida e diagonais sem ganho de velocidade', () => {
  for (const run of [false, true])
    for (const right of [0, 1]) {
      const player = createPlayer(ground)
      for (let i = 0; i < 100; i++)
        updatePlayer(
          player,
          { forward: 1, right, run },
          0,
          0.01,
          [],
          bounds,
          ground
        )
      expect(player.distance).toBeGreaterThan(run ? 2.7 : 1.2)
      expect(player.distance).toBeLessThan(run ? 4.5 : 1.5)
      expect(player.speed).toBeCloseTo(run ? 4.5 : 1.5)
      expect(player.animation).toBe(run ? 'run' : 'walk')
      expect(player.y).toBeCloseTo(ground(player.x, player.z) + 0.03)
      stopPlayer(player)
      expect(player.animation).toBe('idle')
      expect(player.speed).toBe(0)
    }
  const player = createPlayer(ground)
  updatePlayer(
    player,
    { forward: 1, right: 0, run: false },
    -Math.PI / 2,
    0.05,
    [],
    bounds,
    ground
  )
  expect(player.x).toBeGreaterThan(0)
  expect(player.x).toBeLessThan(0.075)
  expect(player.z).toBeCloseTo(0)
})
test('delta limitado não teleporta após suspensão; o recorte temporário bloqueia passo', () => {
  const player = createPlayer(ground)
  updatePlayer(
    player,
    { forward: 1, right: 0, run: true },
    0,
    100,
    [],
    bounds,
    ground
  )
  expect(player.distance).toBe(0)
  for (let i = 0; i < 100; i++)
    updatePlayer(
      player,
      { forward: 1, right: 0, run: true },
      0,
      0.05,
      [],
      { ...bounds, minZ: -1 },
      ground
    )
  expect(player.z).toBeGreaterThanOrEqual(-1 + 0.32)
  expect(player.boundary).toBe(true)
})
test('edificações, cantos, obstáculos e holes: subpassos impedem atravessar paredes', () => {
  const building: Collider = {
    id: 'building',
    type: 'polygon',
    rings: [
      [
        { x: 1, z: -5 },
        { x: 2, z: -5 },
        { x: 2, z: 5 },
        { x: 1, z: 5 }
      ]
    ]
  }
  const result = moveWithCollisions({ x: 0, z: 0 }, 5, 1, [building], bounds)
  expect(result.point.x).toBeLessThan(0.7)
  expect(result.point.z).toBeCloseTo(1)
  expect(result.collision).toBe('building')
  expect(
    blocked(
      { x: 0, z: 0 },
      { id: 'tree', type: 'circle', center: { x: 0.4, z: 0 }, radius: 0.2 }
    )
  ).toBe(true)
  const courtyard: Collider = {
    id: 'court',
    type: 'polygon',
    rings: [
      [
        { x: -5, z: -5 },
        { x: 5, z: -5 },
        { x: 5, z: 5 },
        { x: -5, z: 5 }
      ],
      [
        { x: -2, z: -2 },
        { x: 2, z: -2 },
        { x: 2, z: 2 },
        { x: -2, z: 2 }
      ]
    ]
  }
  expect(blocked({ x: 0, z: 0 }, courtyard)).toBe(false)
  expect(blocked({ x: 3, z: 0 }, courtyard)).toBe(true)
})
