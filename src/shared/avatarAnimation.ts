import type { Object3D } from 'three'

export function createCharacterAnimation(model: Object3D) {
  const joints = ['arm_left', 'arm_right', 'leg_left', 'leg_right'].map(
    (name) => model.getObjectByName(name)
  )
  return (state: {
    animation: 'idle' | 'walk' | 'run'
    distanceMeters: number
  }) => {
    const running = state.animation === 'run'
    const swing =
      state.animation === 'idle'
        ? 0
        : Math.sin((state.distanceMeters / (running ? 2 : 1.2)) * Math.PI * 2)
    joints.forEach((joint, index) => {
      if (joint)
        joint.rotation.x =
          swing *
          (running ? 0.68 : index < 2 ? 0.35 : 0.42) *
          [1, -1, -1, 1][index]
    })
  }
}
