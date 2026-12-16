import { blocked, moveWithCollisions, type Collider } from './physics'
import {
  createBicycle,
  updateBicycle,
  stopBicycle,
  BICYCLE_CONFIG,
  type MobilityWorld
} from './bicycle'
import {
  stopPlayer,
  updatePlayer,
  type PlayerState,
  type PlayerInput
} from './player'
import type { Point } from './geography'

export function createMobility(
  point: Point,
  ground: (x: number, z: number) => number
) {
  return {
    mode: 'foot' as 'foot' | 'bicycle',
    bicycle: createBicycle(point, ground),
    dismountRequested: false,
    message: ''
  }
}
export type MobilityState = ReturnType<typeof createMobility>
export type MobilityProfile={config:typeof BICYCLE_CONFIG;label:string;id:string;mountRange?:number;exitDistance?:number;canDrive?:(point:Point)=>boolean;canDismount?:(point:Point)=>boolean;updateVehicle?:typeof updateBicycle}
const DEFAULT_PROFILE:MobilityProfile={config:BICYCLE_CONFIG,label:'Bicicleta',id:'mobility/bicycle'}
function free(p: Point, radius: number, w: MobilityWorld) {
  const box = {
      minX: p.x - radius,
      maxX: p.x + radius,
      minZ: p.z - radius,
      maxZ: p.z + radius
    },
    b = w.playable
  return (
    Number.isFinite(w.surface(p.x, p.z)) &&
    box.minX >= b.minX &&
    box.maxX <= b.maxX &&
    box.minZ >= b.minZ &&
    box.maxZ <= b.maxZ &&
    !w.collisionSource.query(box).some((c) => blocked(p, c, radius))
  )
}
function pathClear(from: Point, to: Point, w: MobilityWorld) {
  const result = moveWithCollisions(
    from,
    to.x - from.x,
    to.z - from.z,
    w.collisionSource,
    w.playable
  )
  return (
    Math.hypot(result.point.x - to.x, result.point.z - to.z) < 0.01 &&
    [0, 0.25, 0.5, 0.75, 1].every((t) => {
      const x = from.x + (to.x - from.x) * t,
        z = from.z + (to.z - from.z) * t,
        s = w.slope(x, z)
      return (
        Math.abs(w.surface(x, z) - w.surface(from.x, from.z)) <= 0.22 &&
        Math.hypot(s.x, s.z) <= Math.tan((40 * Math.PI) / 180)
      )
    })
  )
}
function dismount(m: MobilityState, p: PlayerState, w: MobilityWorld, profile:MobilityProfile) {
  const bike = m.bicycle
  if(profile.canDismount&&!profile.canDismount(bike)){m.dismountRequested=false;m.message='Desembarque disponível após a ponte.';return false}
  for (const side of [-1, 1]) {
    const point = {
      x: bike.x + Math.cos(bike.heading) * (profile.exitDistance??1.5) * side,
      z: bike.z + Math.sin(bike.heading) * (profile.exitDistance??1.5) * side
    }
    if (free(point, 0.32, w) && pathClear(bike, point, w)) {
      stopPlayer(p)
      Object.assign(p, point, {
        y: w.surface(point.x, point.z) + 0.03,
        heading: bike.heading,
        grounded: true
      })
      m.mode = 'foot'
      m.dismountRequested = false
      m.message = profile===DEFAULT_PROFILE?'Bicicleta estacionada. E para montar por proximidade.':profile.label+' estacionado. E para montar por proximidade.'
      return true
    }
  }
  m.dismountRequested = false
  m.message = 'Sem espaço seguro para desmontar. Afaste-se do obstáculo.'
  return false
}
export function toggleTransport(
  m: MobilityState,
  p: PlayerState,
  w: MobilityWorld,
  profile:MobilityProfile=DEFAULT_PROFILE
) {
  if (m.mode === 'bicycle') {
    if (Math.abs(m.bicycle.driveSpeed) > 0.2 || m.bicycle.speed > 0.2 || !m.bicycle.grounded) {
      m.dismountRequested = true
      m.message = 'Freando para desmontar…'
      return true
    }
    return dismount(m, p, w, profile)
  }
  const b = m.bicycle
  if (
    Math.hypot(p.x - b.x, p.z - b.z) > (profile.mountRange??2.4) ||
    !p.grounded ||
    !b.grounded ||
    p.speed > 0.4 ||
    !free(b, profile.config.radius, {
      playable: w.playable,
      surface: w.surface,
      slope: w.slope,
      collisionSource: w.bicycleCollisionSource ?? w.collisionSource
    }) ||
    !pathClear(p, b, w)
  ) {
    m.message =
      profile===DEFAULT_PROFILE?'Aproxime-se da bicicleta e pare em uma área livre para montar (E).':'Aproxime-se do veículo e pare em uma área livre para montar (E).'
    return false
  }
  stopBicycle(b)
  stopPlayer(p)
  Object.assign(p, { x: b.x, y: b.y, z: b.z, heading: b.heading })
  m.mode = 'bicycle'
  m.message = profile.label+' experimental · E para frear e desmontar.'
  return true
}
export function pauseMobility(m: MobilityState, p: PlayerState) {
  stopPlayer(p)
  stopBicycle(m.bicycle)
  m.dismountRequested = false
}
export function updateMobility(
  m: MobilityState,
  p: PlayerState,
  input: PlayerInput,
  yaw: number,
  dt: number,
  w: MobilityWorld,
  profile:MobilityProfile=DEFAULT_PROFILE
) {
  if (m.mode === 'foot') {
    const floor = w.surface(m.bicycle.x, m.bicycle.z)
    m.bicycle.grounded = Number.isFinite(floor)
    if (Number.isFinite(floor)) {
      m.bicycle.y = floor + 0.03
    }
  }
  if (m.mode === 'bicycle') {
    const previousDistance = m.bicycle.distance
    const drive=profile.updateVehicle??updateBicycle
    drive(
      m.bicycle,
      m.dismountRequested ? { forward: -1, right: 0, run: false } : input,
      dt,
      {
        playable: w.playable,
        surface: w.surface,
        slope: w.slope,
        collisionSource: w.bicycleCollisionSource ?? w.collisionSource
      },profile.config,profile.canDrive
    )
    const b = m.bicycle
    Object.assign(p, {
      x: b.x,
      y: b.y,
      z: b.z,
      heading: b.heading,
      speed: b.speed,
      velocityX: b.velocityX,
      velocityY: b.velocityY,
      velocityZ: b.velocityZ,
      grounded: b.grounded,
      collision: b.collision,
      boundary: b.boundary,
      groundBlock: b.groundBlock,
      slopeDegrees: b.slopeDegrees,
      physicsSteps: b.physicsSteps,
      animation: 'idle'
    })
    p.distance += b.distance - previousDistance
    if (m.dismountRequested && b.speed <= 0.2 && b.grounded) {
      stopBicycle(b)
      dismount(m, p, w, profile)
    }
  } else {
    const parked: Collider = {
      id: profile.id,
      type: 'circle',
      center: m.bicycle,
      radius: profile.config.radius
    }
    updatePlayer(
      p,
      input,
      yaw,
      dt,
      {
        query: (box) => {
          const nearby =
            box.minX <= parked.center.x + parked.radius &&
            box.maxX >= parked.center.x - parked.radius &&
            box.minZ <= parked.center.z + parked.radius &&
            box.maxZ >= parked.center.z - parked.radius
          const candidates = w.collisionSource.query(box)
          return nearby ? [...candidates, parked] : candidates
        }
      },
      w.playable,
      w.surface,
      w.slope
    )
  }
}
