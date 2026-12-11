import type { Object3D } from 'three'
import type { CharacterState } from './characterMotion'

export function createCharacterAnimation(model: Object3D) {
  const joints = ['arm_left', 'arm_right', 'leg_left', 'leg_right'].map((name) => model.getObjectByName(name))
  return (state: CharacterState) => {
    // Ciclo vinculado à distância percorrida, não à frequência de quadros.
    const swing = state.animation === 'walk' ? Math.sin(state.distanceMeters / 1.2 * Math.PI * 2) : 0
    joints.forEach((joint, index) => {
      if (joint) joint.rotation.x = swing * (index < 2 ? 0.35 : 0.42) * ([1, -1, -1, 1][index])
    })
  }
}
