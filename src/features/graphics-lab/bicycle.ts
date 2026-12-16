import {
  createPlayer,
  stopPlayer,
  type PlayerState,
  type PlayerInput
} from './player'
import { moveWithCollisions } from './physics'
import type { LabWorld } from './world'
import type { Point } from './geography'

export type MobilityWorld = Pick<
  LabWorld,
  | 'playable'
  | 'collisionSource'
  | 'surface'
  | 'slope'
  | 'bicycleCollisionSource'
>
export const BICYCLE_CONFIG = {
  maxSpeed: 6,
  reverseMaxSpeed: 0.8,
  acceleration: 1.8,
  braking: 4.5,
  coasting: 0.55,
  radius: 1.05,
  wheelRadius: 0.35,
  wheelbase: 1.16,
  maxSlopeDegrees: 25,
  maxStepHeight: 0.2,
  groundSnap: 0.22,
  gravity: 9.81,
  fixedStep: 1 / 120,
  maxDelta: 0.25
}
export interface BicycleState extends PlayerState {
  driveSpeed: number
  steer: number
  lean: number
  pitch: number
  wheelAngle: number
  pedalPhase: number
}
export function createBicycle(
  point: Point,
  ground: (x: number, z: number) => number
): BicycleState {
  return {
    ...createPlayer(ground),
    ...point,
    y: Number.isFinite(ground(point.x, point.z))
      ? ground(point.x, point.z) + 0.03
      : 0,
    grounded: Number.isFinite(ground(point.x, point.z)),
    driveSpeed: 0,
    steer: 0,
    lean: 0,
    pitch: 0,
    wheelAngle: 0,
    pedalPhase: 0
  }
}
export function stopBicycle(bike: BicycleState) {
  stopPlayer(bike)
  bike.driveSpeed = 0
}
export function updateBicycle(
  b: BicycleState,
  input: PlayerInput,
  dt: number,
  w: MobilityWorld,
  c = BICYCLE_CONFIG,
  canDrive?: (point:Point)=>boolean
) {
  b.physicsSteps = 0
  if (!Number.isFinite(w.surface(b.x, b.z))) {
    stopBicycle(b)
    b.collision = 'stream/unsupported'
    return
  }
  if (!Number.isFinite(dt) || dt < 0 || dt > c.maxDelta) {
    stopBicycle(b)
    return
  }
  b.remainder += dt
  b.collision = null
  b.boundary = false
  b.groundBlock = null
  while (b.remainder + 1e-10 >= c.fixedStep) {
    const step = c.fixedStep
    b.remainder = Math.max(0, b.remainder - step)
    b.physicsSteps++
    const maxSteer =
        0.7 - 0.38 * Math.min(1, Math.abs(b.driveSpeed) / c.maxSpeed),
      targetSteer = Math.max(-1, Math.min(1, input.right)) * maxSteer
    b.steer += (targetSteer - b.steer) * -Math.expm1(-step / 0.16)
    const slope = w.slope(b.x, b.z),
      grade = Math.sin(b.heading) * slope.x - Math.cos(b.heading) * slope.z
    if (input.forward > 0)
      b.driveSpeed = Math.min(
        c.maxSpeed,
        b.driveSpeed + (c.acceleration - Math.max(-0.4, grade * 3)) * step
      )
    else if (input.forward < 0 && input.run)
      // Explicit walking-speed reverse assist, so a front contact is recoverable.
      b.driveSpeed = Math.max(
        -c.reverseMaxSpeed,
        b.driveSpeed - c.braking * step
      )
    else
      b.driveSpeed =
        Math.sign(b.driveSpeed) *
        Math.max(
          0,
          Math.abs(b.driveSpeed) -
            (input.forward < 0 ? c.braking : c.coasting) * step
        )
    if (Math.abs(b.driveSpeed) < 1e-9) b.driveSpeed = 0
    b.heading +=
      Math.max(
        -1.4,
        Math.min(1.4, (b.driveSpeed / c.wheelbase) * Math.tan(b.steer))
      ) * step
    const horizontal = b.driveSpeed / Math.hypot(1, grade),
      vx = Math.sin(b.heading) * horizontal,
      vz = -Math.cos(b.heading) * horizontal
    const result = moveWithCollisions(
      b,
      vx * step,
      vz * step,
      w.collisionSource,
      w.playable,
      c.radius
    )
    let next = result.point
    if(canDrive&&!canDrive(next)){
      next={x:b.x,z:b.z};b.driveSpeed=0;b.collision='road/restricted'
    }
    const front = (p: Point, side: number) =>
      w.surface(
        p.x + Math.sin(b.heading) * c.wheelbase * 0.5 * side,
        p.z - Math.cos(b.heading) * c.wheelbase * 0.5 * side
      )
    const support = (p: Point) =>
      Math.max(w.surface(p.x, p.z), (front(p, 1) + front(p, -1)) / 2) + 0.03
    const g = w.slope(next.x, next.z),
      steep =
        Math.hypot(g.x, g.z) > Math.tan((c.maxSlopeDegrees * Math.PI) / 180)
    if (
      support(next) > b.y + c.maxStepHeight ||
      (steep && (next.x - b.x) * g.x + (next.z - b.z) * g.z > 0)
    ) {
      b.groundBlock =
        support(next) > b.y + c.maxStepHeight ? 'step' : 'slope'
      next = { x: b.x, z: b.z }
      b.driveSpeed = 0
    }
    if (!Number.isFinite(support(next))) {
      stopBicycle(b)
      b.collision = 'stream/unsupported'
      return
    }
    const floor = support(next)
    if (b.grounded && floor - b.y >= -c.groundSnap) {
      b.y = floor
      b.velocityY = 0
    } else {
      b.grounded = false
      b.velocityY = Math.max(-30, b.velocityY - c.gravity * step)
      b.y += b.velocityY * step
      if (b.y <= floor) {
        b.y = floor
        b.velocityY = 0
        b.grounded = true
      }
    }
    const dx = next.x - b.x,
      dz = next.z - b.z,
      traveled = Math.hypot(
        dx,
        dz,
        b.grounded ? dx * slope.x + dz * slope.z : 0
      )
    b.x = next.x
    b.z = next.z
    b.velocityX = dx / step
    b.velocityZ = dz / step
    b.speed = traveled / step
    b.distance += traveled
    b.wheelAngle += (traveled * Math.sign(horizontal)) / c.wheelRadius
    b.pedalPhase =
      (b.pedalPhase +
        ((traveled * Math.sign(horizontal)) / 3) * Math.PI * 2) %
      (Math.PI * 2)
    b.pitch = Math.atan2(front(b, 1) - front(b, -1), c.wheelbase)
    b.lean = -Math.max(
      -0.22,
      Math.min(
        0.22,
        Math.atan(
          (b.speed * b.speed * Math.tan(b.steer)) / (c.wheelbase * 9.81)
        ) * 0.45
      )
    )
    b.slopeDegrees = (Math.atan(Math.hypot(g.x, g.z)) * 180) / Math.PI
    b.collision = result.collision ?? b.collision
    b.boundary ||= result.boundary
    if (result.collision || result.boundary) b.driveSpeed = 0
    b.animation = 'idle'
  }
}
