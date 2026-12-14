import { PerspectiveCamera, Raycaster, Vector3, type Object3D } from 'three'
import type { Orbit } from './input'
import type { PlayerState } from './player'
export function createThirdPersonCamera(
  camera: PerspectiveCamera,
  obstacles: Object3D[],
  ground: (x: number, z: number) => number
) {
  const target = new Vector3(),
    desired = new Vector3(),
    direction = new Vector3()
  const ray = new Raycaster()
  let initialized = false
  return (player: PlayerState, orbit: Orbit, delta: number) => {
    const alpha = -Math.expm1(-Math.max(0, Math.min(0.05, delta)) / 0.1)
    const nextTarget = new Vector3(player.x, player.y + 1.15, player.z)
    if (!initialized) target.copy(nextTarget)
    else target.lerp(nextTarget, alpha)
    desired.set(
      target.x +
        Math.sin(orbit.yaw) * Math.cos(orbit.pitch) * orbit.distance,
      target.y + Math.sin(orbit.pitch) * orbit.distance,
      target.z +
        Math.cos(orbit.yaw) * Math.cos(orbit.pitch) * orbit.distance
    )
    direction.copy(desired).sub(target)
    const distance = direction.length()
    ray.set(target, direction.normalize())
    ray.far = distance
    const hit = ray.intersectObjects(obstacles, false)[0]
    if (hit)
      desired
        .copy(target)
        .addScaledVector(direction, Math.max(0.5, hit.distance - 0.35))
    const floor = ground(desired.x, desired.z)
    desired.y = Math.max(
      desired.y,
      Number.isFinite(floor) ? floor + 0.5 : player.y + 0.5
    )
    if (!initialized || hit) camera.position.copy(desired)
    else camera.position.lerp(desired, alpha)
    camera.position.y = Math.max(
      camera.position.y,
      Number.isFinite(ground(camera.position.x, camera.position.z))
        ? ground(camera.position.x, camera.position.z) + 0.5
        : player.y + 0.5
    )
    camera.lookAt(target)
    initialized = true
  }
}
