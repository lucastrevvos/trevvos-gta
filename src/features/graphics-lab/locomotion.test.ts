import { describe, expect, test } from 'vitest'
import { blocked, moveWithCollisions, type Collider } from './physics'
import { createPlayer, stopPlayer, updatePlayer, PLAYER_CONFIG } from './player'

const bounds = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 }
const flat: (x: number, z: number) => number = () => 0
const idle = { forward: 0, right: 0, run: false }
const walk = { ...idle, right: 1 }
const run = { ...walk, run: true }
function simulate(seconds: number, hz = 60, input = run, ground = flat) {
  const state = createPlayer(ground)
  for (let frame = 0; frame < seconds * hz; frame++)
    updatePlayer(state, input, 0, 1 / hz, [], bounds, ground)
  return state
}
function box(
  id: string,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): Collider {
  return {
    id,
    type: 'polygon',
    rings: [
      [
        { x: minX, z: minZ },
        { x: maxX, z: minZ },
        { x: maxX, z: maxZ },
        { x: minX, z: maxZ }
      ]
    ]
  }
}

describe('TDD #30: velocidade métrica, inércia e tempo', () => {
  test('acelera sem salto, freia progressivamente, repousa sem deriva', () => {
    const state = createPlayer(flat)
    updatePlayer(state, walk, 0, 1 / 60, [], bounds, flat)
    expect(state.speed).toBeGreaterThan(0)
    expect(state.speed).toBeLessThan(0.2)
    for (let i = 0; i < 60; i++)
      updatePlayer(state, run, 0, 1 / 60, [], bounds, flat)
    expect(state.speed).toBeCloseTo(4.5, 6)
    const before = state.x
    updatePlayer(state, idle, 0, 1 / 60, [], bounds, flat)
    expect(state.x).toBeGreaterThan(before)
    expect(state.speed).toBeGreaterThan(4)
    for (let i = 0; i < 90; i++)
      updatePlayer(state, idle, 0, 1 / 60, [], bounds, flat)
    const stopped = state.x
    expect(state.speed).toBe(0)
    expect(state.animation).toBe('idle')
    for (let i = 0; i < 60; i++)
      updatePlayer(state, idle, 0, 1 / 60, [], bounds, flat)
    expect(state.x).toBe(stopped)
  })
  test('diagonais normalizadas e velocidades máximas preservadas', () => {
    for (const input of [walk, run]) {
      const straight = simulate(2, 60, input)
      const diagonal = simulate(2, 60, { ...input, forward: 1 })
      expect(diagonal.distance).toBeCloseTo(straight.distance, 6)
      expect(straight.speed).toBeCloseTo(input.run ? 4.5 : 1.5, 6)
    }
  })
  test('reversão freia antes de inverter e soltar corrida reduz para caminhada', () => {
    const state = simulate(1)
    const before = state.x
    updatePlayer(state, { ...run, right: -1 }, 0, 1 / 60, [], bounds, flat)
    expect(state.x).toBeGreaterThan(before)
    expect(state.speed).toBeLessThan(4.5)
    for (let i = 0; i < 90; i++)
      updatePlayer(state, { ...walk, right: -1 }, 0, 1 / 60, [], bounds, flat)
    expect(state.velocityX).toBeCloseTo(-1.5, 6)
    expect(state.animation).toBe('walk')
  })
  test('10/30/60/144 Hz percorrem a mesma distância; suspensão e blur não guardam impulso', () => {
    const reference = simulate(2, 60)
    for (const hz of [10, 30, 144]) {
      const state = simulate(2, hz)
      expect(state.x).toBeCloseTo(reference.x, 5)
      expect(state.speed).toBeCloseTo(reference.speed, 5)
    }
    const state = simulate(1)
    const x = state.x
    updatePlayer(state, run, 0, 20, [], bounds, flat)
    expect(state.x).toBe(x)
    expect(state.speed).toBe(0)
    updatePlayer(state, run, 0, 1 / 60, [], bounds, flat)
    stopPlayer(state)
    updatePlayer(state, idle, 0, 1 / 60, [], bounds, flat)
    expect(state.velocityX).toBe(0)
    expect(state.velocityY).toBe(0)
  })
})

describe('TDD #30: contato, degraus, rampas e gravidade', () => {
  test('rampa admissível mantém apoio, distância superficial e velocidade sem tremor', () => {
    const ramp = (x: number) => x * 0.25
    const state = simulate(2, 60, walk, ramp)
    expect(state.grounded).toBe(true)
    expect(state.y).toBeCloseTo(ramp(state.x) + 0.03, 6)
    expect(state.distance).toBeCloseTo(Math.hypot(state.x, state.y - 0.03), 4)
    expect(state.speed).toBeLessThanOrEqual(1.5 + 1e-6)
  })
  test('sobe meio-fio pequeno; não escala degrau alto nem rampa íngreme', () => {
    const curb = (x: number) => (x >= 0.5 ? 0.18 : 0)
    const highStep = (x: number) => (x >= 0.5 ? 0.6 : 0)
    const steep = (x: number) => Math.max(0, x - 0.5) * 2
    expect(simulate(2, 60, walk, curb).x).toBeGreaterThan(1)
    const blockedStep = simulate(2, 60, walk, highStep)
    expect(blockedStep.x).toBeLessThan(0.5)
    expect(blockedStep.y).toBeCloseTo(0.03)
    expect(simulate(2, 60, walk, steep).x).toBeLessThan(0.55)
  })
  test('descida pequena tem snap; queda alta cai por gravidade e aterrissa sem atravessar o piso', () => {
    const curb = (x: number) => (x >= 0.5 ? -0.18 : 0)
    const drop = (x: number) => (x >= 0.5 ? -1 : 0)
    expect(simulate(1, 60, walk, curb).grounded).toBe(true)
    const state = createPlayer(drop)
    let airborne = false
    for (let i = 0; i < 120; i++) {
      updatePlayer(state, walk, 0, 1 / 60, [], bounds, drop)
      if (state.x >= 0.5 && state.y > -0.9) {
        airborne = true
        expect(state.grounded).toBe(false)
        expect(state.y).toBeGreaterThan(-0.97)
      }
      expect(state.y).toBeGreaterThanOrEqual(drop(state.x) + 0.03 - 1e-8)
    }
    expect(airborne).toBe(true)
    expect(state.grounded).toBe(true)
    expect(state.velocityY).toBe(0)
    expect(state.y).toBeCloseTo(-0.97)
  })
  test('parado em rampa não escorrega e delta inválido não corrompe estado', () => {
    const ramp = (x: number) => x * 0.2
    const state = createPlayer(ramp)
    for (const dt of [NaN, Infinity, -1, 0, 1 / 60])
      updatePlayer(state, idle, 0, dt, [], bounds, ramp)
    expect(
      [state.x, state.y, state.z, state.speed, state.distance].every(
        Number.isFinite
      )
    ).toBe(true)
    expect(state.x).toBe(0)
    expect(state.grounded).toBe(true)
    expect(PLAYER_CONFIG.walkSpeed).toBe(1.5)
  })
  test('entrar em rampa não aumenta a velocidade superficial; soltar Shift ainda freia gradualmente', () => {
    const ramp = (x: number) => Math.max(0, x - 0.5) * 0.5
    const state = createPlayer(ramp)
    for (let i = 0; i < 180; i++) {
      updatePlayer(state, walk, 0, 1 / 60, [], bounds, ramp)
      expect(state.speed).toBeLessThanOrEqual(1.5 + 1e-6)
    }
    const running = simulate(2)
    updatePlayer(running, walk, 0, 1 / 60, [], bounds, flat)
    expect(running.speed).toBeGreaterThan(4)
    expect(running.speed).toBeLessThan(4.5)
  })
})

describe('TDD #30: colisão contínua, cantos e deslizamento', () => {
  test('parede inclinada desliza pela tangente, sem viés de eixos', () => {
    const wall: Collider = {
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
    }
    const hit = moveWithCollisions({ x: 0, z: 0 }, 2, 0, [wall], bounds)
    expect(hit.point.x).toBeGreaterThan(1)
    expect(hit.point.z).toBeLessThan(-0.5)
    expect(blocked(hit.point, wall)).toBe(false)
    expect(hit.collision).toBe('diagonal')
  })
  test('parede fina e obstáculo circular não são atravessados mesmo em deslocamento longo', () => {
    for (const collider of [
      box('thin', 1, 1.001, -10, 10),
      {
        id: 'pole',
        type: 'circle',
        center: { x: 1, z: 0 },
        radius: 0.015
      } satisfies Collider
    ]) {
      const hit = moveWithCollisions({ x: 0, z: 0 }, 20, 0, [collider], bounds)
      expect(hit.point.x).toBeLessThan(0.7)
      expect(blocked(hit.point, collider)).toBe(false)
    }
  })
  test('canto côncavo bloqueia duas normais, recuo libera sem aderência', () => {
    const walls = [box('x', 1, 2, -10, 2), box('z', -10, 2, 1, 2)]
    const hit = moveWithCollisions({ x: 0, z: 0 }, 5, 5, walls, bounds)
    expect(hit.point.x).toBeLessThan(0.681)
    expect(hit.point.z).toBeLessThan(0.681)
    expect(walls.every((wall) => !blocked(hit.point, wall))).toBe(true)
    const back = moveWithCollisions(hit.point, -1, -1, walls, bounds)
    expect(back.point.x).toBeLessThan(0)
    expect(back.point.z).toBeLessThan(0)
  })
  test('colisão mantém componente tangencial e animação mede deslocamento real', () => {
    const walls = [box('wall', 1, 2, -10, 10)]
    const state = createPlayer(flat)
    let previousDistance = 0
    for (let i = 0; i < 120; i++) {
      const previous = { ...state }
      updatePlayer(
        state,
        { ...walk, forward: 1 },
        0,
        1 / 60,
        walls,
        bounds,
        flat
      )
      const chord = Math.hypot(state.x - previous.x, state.z - previous.z)
      // A frame may contain both the impact approach and a tangent segment.
      expect(state.distance - previousDistance).toBeGreaterThanOrEqual(
        chord - 1e-8
      )
      expect(state.distance - previousDistance).toBeLessThanOrEqual(
        1.5 / 60 + 1e-8
      )
      previousDistance = state.distance
    }
    expect(state.x).toBeLessThan(0.681)
    expect(state.z).toBeLessThan(-1)
    expect(state.velocityX).toBeCloseTo(0)
    expect(state.velocityZ).toBeLessThan(-0.5)
  })
  test('contatos e recuo são equivalentes a 10/60/144 FPS, incluindo limite temporário', () => {
    const obstacles = [
      box('corner-x', 1, 2, -3, 3),
      box('corner-z', -3, 3, 1, 2)
    ]
    const results = [10, 60, 144].map((hz) => {
      const state = createPlayer(flat)
      for (let i = 0; i < 2 * hz; i++)
        updatePlayer(
          state,
          { ...run, forward: -1 },
          0,
          1 / hz,
          obstacles,
          bounds,
          flat
        )
      expect(obstacles.every((c) => !blocked(state, c))).toBe(true)
      for (let i = 0; i < hz; i++)
        updatePlayer(
          state,
          { ...run, right: -1, forward: 1 },
          0,
          1 / hz,
          obstacles,
          bounds,
          flat
        )
      return state
    })
    for (const result of results) {
      expect(result.x).toBeCloseTo(results[0].x, 5)
      expect(result.z).toBeCloseTo(results[0].z, 5)
    }
    const state = createPlayer(flat)
    for (let i = 0; i < 30; i++)
      updatePlayer(state, run, 0, 0.1, [], { ...bounds, maxX: 1 }, flat)
    expect(state.x).toBeLessThanOrEqual(0.68)
    expect(state.boundary).toBe(true)
    expect(state.speed).toBe(0)
  })
  test('não sobe numa plataforma durante queda; apoio e impulso não se confundem', () => {
    const state = createPlayer(flat)
    state.grounded = false
    state.y = 0.2
    state.velocityY = -1
    const ledge = (x: number) => (x > 0.01 ? 0.3 : 0)
    for (let i = 0; i < 60; i++)
      updatePlayer(state, run, 0, 1 / 60, [], bounds, ledge)
    expect(state.x).toBeLessThanOrEqual(0.01)
    expect(state.y).toBeCloseTo(0.03)
  })
})
