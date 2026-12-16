import { AnimationMixer, Group, Mesh, Object3D, SkinnedMesh } from 'three'
import { normalizeCharacter } from '../../shared/avatarAsset'
import { createCharacterAnimation } from '../../shared/avatarAnimation'
import { createCyclingPose, type CyclingPose } from './cyclingPose'

export interface VisualMotion {
  cycling?: CyclingPose
  x: number
  y: number
  z: number
  heading: number
  speed: number
  distance: number
  animation: 'idle' | 'walk' | 'run'
}
export interface VisualDiagnostics {
  kind: 'human' | 'original'
  fallback: boolean
  weights: { idle: number; walk: number; run: number }
  phase: number
  playbackRate: number
  heading: number
}
export interface LocomotionSettings {
  walkStrideMeters: number
  walkPhaseOffset: number
  runStrideMeters: number
}
export interface CharacterVisual {
  model: Group
  update: (motion: VisualMotion, delta: number) => void
  snapshot: () => VisualDiagnostics
  dispose: () => void
}

// Presentation consumes a read-only motion DTO. It never owns input, simulation,
// collision, geographical position or camera. A different rig needs a new descriptor.
export function createCharacterVisual(
  avatar: Object3D,
  heightMeters = 1.75
): CharacterVisual {
  const model = normalizeCharacter(avatar, heightMeters)
  let skinned = false
  model.traverse((object) => {
    if (object instanceof Mesh)
      object.castShadow = object.receiveShadow = true
    if (object instanceof SkinnedMesh) skinned = true
  })
  const kind =
    avatar.userData.characterVariant === 'human' && skinned
      ? 'human'
      : 'original'
  const mixer = kind === 'human' ? new AnimationMixer(avatar) : null
  const procedural = createCharacterAnimation(model)
  const cyclingPose = createCyclingPose(model)
  let wasCycling = false
  const settings: LocomotionSettings = avatar.userData.locomotion ?? {
    walkStrideMeters: 1.2,
    runStrideMeters: 2,
    walkPhaseOffset: 0
  }
  const clips = ['idle', 'walk', 'run'].map((name) =>
    avatar.animations.find((clip) => clip.name === name)
  )
  if (mixer && clips.some((clip) => !clip))
    throw new Error('Rig sem clipes de locomoção completos')
  const actions = clips.map((clip) =>
    mixer && clip ? mixer.clipAction(clip).play() : null
  )
  if (actions[1]) actions[1].paused = true
  if (actions[2]) actions[2].paused = true
  const weights = { idle: 1, walk: 0, run: 0 }
  let initialized = false,
    heading = 0,
    previousDistance = 0,
    phase = 0,
    playbackRate = 0,
    disposed = false
  return {
    model,
    update(motion, delta) {
      if (disposed) return
      if (motion.cycling) {
        model.position.set(
          motion.x,
          motion.y + (motion.cycling.standing?.195:kind === 'human' ? 0.08 : 0.22),
          motion.z
        )
        model.rotation.set(0, Math.PI - motion.heading, 0)
        model.rotateX(-motion.cycling.pitch)
        model.rotateZ(-motion.cycling.lean)
        cyclingPose.apply(motion.cycling)
        wasCycling = true
        heading = motion.heading
        previousDistance = motion.distance
        return
      }
      if (wasCycling) {
        cyclingPose.restore()
        wasCycling = false
        model.rotation.x = 0
        model.rotation.z = 0
      }
      const dt = Number.isFinite(delta)
        ? Math.max(0, Math.min(0.25, delta))
        : 0
      if (!initialized) {
        heading = motion.heading
        previousDistance = motion.distance
        initialized = true
      }
      const angle = Math.atan2(
        Math.sin(motion.heading - heading),
        Math.cos(motion.heading - heading)
      )
      const turn = angle * -Math.expm1(-dt / 0.09)
      heading += Math.max(-8 * dt, Math.min(8 * dt, turn))
      model.position.set(motion.x, motion.y, motion.z)
      model.rotation.y = Math.PI - heading
      const alpha = -Math.expm1(-dt / 0.08)
      const state = motion.speed < 0.01 ? 'idle' : motion.animation
      for (const key of ['idle', 'walk', 'run'] as const)
        weights[key] += ((key === state ? 1 : 0) - weights[key]) * alpha
      const traveled = Math.max(0, motion.distance - previousDistance)
      previousDistance = motion.distance
      const movingWeight = weights.walk + weights.run
      const inverseStride =
        movingWeight > 0.001
          ? (weights.walk / settings.walkStrideMeters +
              weights.run / settings.runStrideMeters) /
            movingWeight
          : 1 / settings.walkStrideMeters
      // Distance clock: collisions/idle cannot play a full-speed walking cycle.
      // A presentation frame can consume one more fixed physics tick than its
      // own duration (e.g. 144 Hz renderer / 120 Hz physics).
      if (traveled <= 4.5 * (dt + 1 / 120) + 0.001)
        phase = (phase + traveled * inverseStride) % 1
      playbackRate =
        state === 'idle'
          ? 0
          : motion.speed /
            (state === 'run'
              ? settings.runStrideMeters / (clips[2]?.duration ?? 1)
              : settings.walkStrideMeters / (clips[1]?.duration ?? 1))
      if (mixer) {
        actions[0]!.setEffectiveWeight(weights.idle)
        actions[1]!.setEffectiveWeight(weights.walk)
        actions[2]!.setEffectiveWeight(weights.run)
        actions[1]!.time =
          ((phase + settings.walkPhaseOffset) % 1) * clips[1]!.duration
        actions[2]!.time = phase * clips[2]!.duration
        mixer.update(dt)
      } else
        procedural({
          animation: motion.animation,
          distanceMeters: motion.distance
        })
    },
    snapshot: () => ({
      kind,
      fallback: Boolean(avatar.userData.characterFallback),
      weights: { ...weights },
      phase,
      playbackRate,
      heading
    }),
    dispose() {
      if (disposed) return
      disposed = true
      mixer?.stopAllAction()
      mixer?.uncacheRoot(avatar)
    }
  }
}
