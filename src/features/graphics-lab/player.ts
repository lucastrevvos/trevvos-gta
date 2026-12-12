import type { Bounds, Point } from './geography'
import { moveWithCollisions, type Collider } from './physics'

export interface PlayerState {
  x: number
  y: number
  z: number
  heading: number
  speed: number
  distance: number
  animation: 'idle' | 'walk' | 'run'
  collision: string | null
  boundary: boolean
}
export interface PlayerInput {
  forward: number
  right: number
  run: boolean
}
export const PLAYER_CONFIG = {
  walkSpeed: 1.5,
  runSpeed: 4.5,
  maxDelta: 0.05
} as const
export function createPlayer(
  ground: (x: number, z: number) => number
): PlayerState {
  return {
    x: 0,
    z: 0,
    y: ground(0, 0) + 0.03,
    heading: 0,
    speed: 0,
    distance: 0,
    animation: 'idle',
    collision: null,
    boundary: false
  }
}
export function updatePlayer(
  state: PlayerState,
  input: PlayerInput,
  yaw: number,
  dt: number,
  colliders: Collider[],
  bounds: Bounds,
  ground: (x: number, z: number) => number
) {
  const delta = Math.max(
    0,
    Math.min(PLAYER_CONFIG.maxDelta, Number.isFinite(dt) ? dt : 0)
  )
  const magnitude = Math.hypot(input.forward, input.right)
  state.speed = 0
  state.animation = 'idle'
  state.collision = null
  if (!magnitude || !delta) return
  const speed = input.run ? PLAYER_CONFIG.runSpeed : PLAYER_CONFIG.walkSpeed
  const dx =
    ((input.forward * -Math.sin(yaw) + input.right * Math.cos(yaw)) /
      magnitude) *
    speed *
    delta
  const dz =
    ((input.forward * -Math.cos(yaw) - input.right * Math.sin(yaw)) /
      magnitude) *
    speed *
    delta
  const result = moveWithCollisions(state, dx, dz, colliders, bounds)
  const distance = Math.hypot(
    result.point.x - state.x,
    result.point.z - state.z
  )
  if (distance > 0.000001) {
    state.heading = Math.atan2(
      result.point.x - state.x,
      -(result.point.z - state.z)
    )
    state.animation = input.run ? 'run' : 'walk'
    state.distance += distance
    state.speed = distance / delta
  }
  state.x = result.point.x
  state.z = result.point.z
  state.y = ground(state.x, state.z) + 0.03
  state.collision = result.collision
  state.boundary = result.boundary
}
export function stopPlayer(state: PlayerState) {
  state.speed = 0
  state.animation = 'idle'
}
export function playableBounds(bounds: Bounds, inset = 14): Bounds {
  return {
    minX: bounds.minX + inset,
    maxX: bounds.maxX - inset,
    minZ: bounds.minZ + inset,
    maxZ: bounds.maxZ - inset
  }
}
export function nearestEntity<T extends { point: Point }>(
  point: Point,
  entities: T[]
) {
  return entities.reduce<T | null>(
    (best, candidate) =>
      Math.hypot(candidate.point.x - point.x, candidate.point.z - point.z) <
        25 &&
      (!best ||
        Math.hypot(candidate.point.x - point.x, candidate.point.z - point.z) <
          Math.hypot(best.point.x - point.x, best.point.z - point.z))
        ? candidate
        : best,
    null
  )
}
