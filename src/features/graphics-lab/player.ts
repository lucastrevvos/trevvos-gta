import type { Bounds, Point } from './geography'
import { moveWithCollisions, slide, type ColliderSource } from './physics'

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
  velocityX: number
  velocityY: number
  velocityZ: number
  grounded: boolean
  slopeDegrees: number
  groundBlock: 'slope' | 'step' | null
  remainder: number
  physicsSteps: number
}
export interface PlayerInput {
  forward: number
  right: number
  run: boolean
}
export const PLAYER_CONFIG = {
  walkSpeed: 1.5,
  runSpeed: 4.5,
  acceleration: 6,
  braking: 9,
  turnAcceleration: 10,
  gravity: 9.81,
  terminalSpeed: 30,
  maxSlopeDegrees: 40,
  maxStepHeight: 0.22,
  groundSnap: 0.22,
  groundClearance: 0.03,
  fixedStep: 1 / 120,
  maxDelta: 0.25
} as const
export function createPlayer(
  ground: (x: number, z: number) => number
): PlayerState {
  return {
    x: 0,
    z: 0,
    y: ground(0, 0) + PLAYER_CONFIG.groundClearance,
    heading: 0,
    speed: 0,
    distance: 0,
    animation: 'idle',
    collision: null,
    boundary: false,
    velocityX: 0,
    velocityY: 0,
    velocityZ: 0,
    grounded: true,
    slopeDegrees: 0,
    groundBlock: null,
    remainder: 0,
    physicsSteps: 0
  }
}
export function updatePlayer(
  state: PlayerState,
  input: PlayerInput,
  yaw: number,
  dt: number,
  colliders: ColliderSource,
  bounds: Bounds,
  ground: (x: number, z: number) => number,
  gradient: (x: number, z: number) => Point = (x, z) =>
    surfaceGradient(ground, x, z)
) {
  state.physicsSteps = 0
  if (!Number.isFinite(ground(state.x, state.z))) {
    stopPlayer(state)
    state.collision = 'stream/unsupported'
    return
  }
  if (!Number.isFinite(dt) || dt < 0 || dt > PLAYER_CONFIG.maxDelta) {
    stopPlayer(state)
    return
  }
  if (!dt) return
  const magnitude = Math.hypot(input.forward, input.right)
  state.collision = null
  state.boundary = false
  state.groundBlock = null
  const direction = magnitude
    ? {
        x:
          (input.forward * -Math.sin(yaw) + input.right * Math.cos(yaw)) /
          magnitude,
        z:
          (input.forward * -Math.cos(yaw) - input.right * Math.sin(yaw)) /
          magnitude
      }
    : { x: 0, z: 0 }
  const targetSpeed = magnitude
    ? input.run
      ? PLAYER_CONFIG.runSpeed
      : PLAYER_CONFIG.walkSpeed
    : 0
  state.remainder += dt
  const step = PLAYER_CONFIG.fixedStep
  // The same bounded 120 Hz simulation at 10, 30, 60 or 144 rendered FPS.
  while (state.remainder + 1e-10 >= step) {
    state.remainder = Math.max(0, state.remainder - step)
    state.physicsSteps++
    const slope = gradient(state.x, state.z)
    const grade = direction.x * slope.x + direction.z * slope.z
    const targetScale = targetSpeed / Math.hypot(1, grade)
    const target = {
      x: direction.x * targetScale,
      z: direction.z * targetScale
    }
    const previous = { x: state.x, z: state.z }
    const previousSpeed = Math.hypot(state.velocityX, state.velocityZ)
    const reversing =
      state.velocityX * target.x + state.velocityZ * target.z < 0
    const rate = reversing
      ? PLAYER_CONFIG.turnAcceleration
      : targetSpeed < previousSpeed
        ? PLAYER_CONFIG.braking
        : PLAYER_CONFIG.acceleration
    const change = {
      x: target.x - state.velocityX,
      z: target.z - state.velocityZ
    }
    const factor = Math.min(
      1,
      (rate * step) / (Math.hypot(change.x, change.z) || 1)
    )
    state.velocityX += change.x * factor
    state.velocityZ += change.z * factor
    // A change in floor gradient must not manufacture extra surface speed.
    // Preserve the prior ceiling while braking from run to walk or to rest.
    const surfaceSpeed = Math.hypot(
      state.velocityX,
      state.velocityZ,
      state.grounded
        ? state.velocityX * slope.x + state.velocityZ * slope.z
        : 0
    )
    const ceiling = Math.max(targetSpeed, state.speed)
    if (surfaceSpeed > ceiling && surfaceSpeed > 0) {
      state.velocityX *= ceiling / surfaceSpeed
      state.velocityZ *= ceiling / surfaceSpeed
    }
    const result = moveWithCollisions(
      state,
      state.velocityX * step,
      state.velocityZ * step,
      colliders,
      bounds
    )
    let next = result.point
    if (result.collision) state.collision = result.collision
    state.boundary ||= result.boundary
    for (const normal of result.normals) {
      const velocity = slide(
        { x: state.velocityX, z: state.velocityZ },
        normal
      )
      state.velocityX = velocity.x
      state.velocityZ = velocity.z
    }
    const nextSlope = gradient(next.x, next.z)
    const steep =
      (Math.atan(Math.hypot(nextSlope.x, nextSlope.z)) * 180) / Math.PI >
      PLAYER_CONFIG.maxSlopeDegrees
    const uphill =
      (next.x - state.x) * nextSlope.x + (next.z - state.z) * nextSlope.z >
      1e-9
    const tooHigh =
      ground(next.x, next.z) + PLAYER_CONFIG.groundClearance >
      state.y + (state.grounded ? PLAYER_CONFIG.maxStepHeight : 0)
    if (tooHigh || (steep && uphill)) {
      state.groundBlock = tooHigh ? 'step' : 'slope'
      // Keep a safe fraction of the path, then project along the local contour.
      // Height discontinuities use a wider probe to recover a useful wall normal.
      let low = 0,
        high = 1
      for (let i = 0; i < 10; i++) {
        const t = (low + high) / 2,
          x = state.x + (next.x - state.x) * t,
          z = state.z + (next.z - state.z) * t
        const g = gradient(x, z)
        if (
          ground(x, z) + PLAYER_CONFIG.groundClearance >
            state.y + (state.grounded ? PLAYER_CONFIG.maxStepHeight : 0) ||
          (Math.hypot(g.x, g.z) >
            Math.tan((PLAYER_CONFIG.maxSlopeDegrees * Math.PI) / 180) &&
            uphill)
        )
          high = t
        else low = t
      }
      const edge = {
        x: state.x + (next.x - state.x) * low,
        z: state.z + (next.z - state.z) * low
      }
      const g = tooHigh
        ? surfaceGradient(ground, next.x, next.z, 0.1, false)
        : nextSlope
      const length = Math.hypot(g.x, g.z)
      const normal =
        length > 1e-9
          ? { x: -g.x / length, z: -g.z / length }
          : {
              x:
                -(next.x - state.x) /
                (Math.hypot(next.x - state.x, next.z - state.z) || 1),
              z:
                -(next.z - state.z) /
                (Math.hypot(next.x - state.x, next.z - state.z) || 1)
            }
      const tangent = slide(
        { x: next.x - edge.x, z: next.z - edge.z },
        normal
      )
      const candidate = moveWithCollisions(
        edge,
        tangent.x,
        tangent.z,
        colliders,
        bounds
      ).point
      const candidateSlope = gradient(candidate.x, candidate.z)
      next =
        ground(candidate.x, candidate.z) + PLAYER_CONFIG.groundClearance <=
          state.y + (state.grounded ? PLAYER_CONFIG.maxStepHeight : 0) &&
        Math.hypot(candidateSlope.x, candidateSlope.z) <=
          Math.tan((PLAYER_CONFIG.maxSlopeDegrees * Math.PI) / 180)
          ? candidate
          : edge
      const velocity = slide(
        { x: state.velocityX, z: state.velocityZ },
        normal
      )
      state.velocityX = velocity.x
      state.velocityZ = velocity.z
    }
    if (!Number.isFinite(ground(next.x, next.z))) {
      stopPlayer(state)
      state.collision = 'stream/unsupported'
      return
    }
    const floor = ground(next.x, next.z) + PLAYER_CONFIG.groundClearance
    const heightDifference = floor - state.y
    const wasGrounded = state.grounded
    if (state.grounded && heightDifference >= -PLAYER_CONFIG.groundSnap) {
      state.y = floor
      state.velocityY = 0
    } else {
      state.grounded = false
      state.velocityY = Math.max(
        -PLAYER_CONFIG.terminalSpeed,
        state.velocityY - PLAYER_CONFIG.gravity * step
      )
      state.y += state.velocityY * step
      if (state.y <= floor) {
        state.y = floor
        state.velocityY = 0
        state.grounded = true
      }
    }
    const dx = next.x - previous.x,
      dz = next.z - previous.z
    // Surface distance excludes instantaneous step offsets and vertical falling.
    const traveled = Math.hypot(
      dx,
      dz,
      wasGrounded && state.grounded ? dx * slope.x + dz * slope.z : 0
    )
    state.x = next.x
    state.z = next.z
    state.distance += traveled
    state.speed = traveled / step
    state.slopeDegrees =
      (Math.atan(Math.hypot(nextSlope.x, nextSlope.z)) * 180) / Math.PI
    if (Math.hypot(dx, dz) > 1e-8) state.heading = Math.atan2(dx, -dz)
    state.animation =
      !state.grounded || state.speed < 0.01
        ? 'idle'
        : state.speed > 1.7
          ? 'run'
          : 'walk'
  }
}
export function stopPlayer(state: PlayerState) {
  state.speed = 0
  state.animation = 'idle'
  state.velocityX = 0
  state.velocityY = 0
  state.velocityZ = 0
  state.remainder = 0
  state.physicsSteps = 0
}
export function surfaceGradient(
  ground: (x: number, z: number) => number,
  x: number,
  z: number,
  probe = 0.01,
  ignoreCurbs = true
): Point {
  const derivative = (dx: number, dz: number) => {
    const at = (t: number) => ground(x + dx * t * probe, z + dz * t * probe)
    const left = at(-1),
      right = at(1)
    if (!ignoreCurbs) return (right - left) / (2 * probe)
    // Median rejects a discontinuous step's derivative; height tests still limit
    // its actual rise. A continuous steep ramp keeps its full physical slope.
    return [
      (left - at(-2)) / probe,
      (right - left) / (2 * probe),
      (at(2) - right) / probe
    ].sort((a, b) => a - b)[1]
  }
  return { x: derivative(1, 0), z: derivative(0, 1) }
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
        Math.hypot(
          candidate.point.x - point.x,
          candidate.point.z - point.z
        ) < Math.hypot(best.point.x - point.x, best.point.z - point.z))
        ? candidate
        : best,
    null
  )
}
