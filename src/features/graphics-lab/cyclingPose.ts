import { Bone, Object3D, Quaternion, Vector3 } from 'three'

export interface CyclingPose {
  standing?:boolean
  phase: number
  steer: number
  lean: number
  pitch: number
}
// Small two-segment pose solver for the existing rig only. No physics/input or
// animation asset changes. Targets are saddle/pedals/grips in avatar-local metres.
export function createCyclingPose(model: Object3D) {
  const rest = new Map<Object3D, Quaternion>()
  model.traverse((o) => {
    if (
      o instanceof Bone ||
      ['arm_left', 'arm_right', 'leg_left', 'leg_right'].includes(o.name)
    )
      rest.set(o, o.quaternion.clone())
  })
  function restore() {
    for (const [bone, q] of rest) bone.quaternion.copy(q)
  }
  function rotateTo(bone: Object3D, from: Vector3, to: Vector3) {
    const world = bone.getWorldQuaternion(new Quaternion()),
      parent = bone.parent!.getWorldQuaternion(new Quaternion())
    bone.quaternion.copy(
      parent
        .invert()
        .multiply(
          new Quaternion()
            .setFromUnitVectors(from.normalize(), to.normalize())
            .multiply(world)
        )
    )
    bone.updateWorldMatrix(true, true)
  }
  function limb(
    aName: string,
    bName: string,
    cName: string,
    target: Vector3,
    pole: Vector3
  ) {
    const a = model.getObjectByName(aName),
      b = model.getObjectByName(bName),
      c = model.getObjectByName(cName)
    if (!a || !b || !c) return
    const A = a.getWorldPosition(new Vector3()),
      B = b.getWorldPosition(new Vector3()),
      C = c.getWorldPosition(new Vector3())
    const targetWorld = model.localToWorld(target),
      poleWorld = model.localToWorld(pole),
      l1 = A.distanceTo(B),
      l2 = B.distanceTo(C)
    const distance = Math.max(
        0.001,
        Math.min(l1 + l2 - 0.001, A.distanceTo(targetWorld))
      ),
      direction = targetWorld.clone().sub(A).normalize()
    const along =
        (l1 * l1 - l2 * l2 + distance * distance) / (2 * distance),
      normal = poleWorld.sub(A)
    normal.addScaledVector(direction, -normal.dot(direction)).normalize()
    const elbow = A.clone()
      .addScaledVector(direction, along)
      .addScaledVector(
        normal,
        Math.sqrt(Math.max(0, l1 * l1 - along * along))
      )
    rotateTo(a, B.clone().sub(A), elbow.sub(A))
    const nextB = b.getWorldPosition(new Vector3()),
      nextC = c.getWorldPosition(new Vector3())
    rotateTo(b, nextC.sub(nextB), targetWorld.sub(nextB))
  }
  return {
    restore,
    apply(p: CyclingPose) {
      restore()
      const spine = model.getObjectByName('spine')
      if (spine) spine.rotateX(p.standing?.10:.28)
      model.updateMatrixWorld(true)
      for (const [side, suffix] of [
        [1, 'L'],
        [-1, 'R']
      ] as const) {
        limb(
          `thigh_${suffix}`,
          `calf_${suffix}`,
          `foot_${suffix}`,
          new Vector3(
            side * (p.standing?.065:.2),
            p.standing?0:0.43 - side * 0.17 * Math.cos(p.phase),
            p.standing?side*.13:-0.08 - side * 0.17 * Math.sin(p.phase)
          ),
          new Vector3(side * 0.23, 0.6, 0.8)
        )
        limb(
          `upperarm_${suffix}`,
          `forearm_${suffix}`,
          `hand_${suffix}`,
          new Vector3(side * (p.standing?.24:.3), p.standing?.92:1.04, (p.standing?.33:.4) + side * p.steer * 0.12),
          new Vector3(side * 0.65, 1.05, 0.15)
        )
      }
      for (const [i, name] of [
        'arm_left',
        'arm_right',
        'leg_left',
        'leg_right'
      ].entries()) {
        const joint = model.getObjectByName(name)
        if (joint)
          joint.rotateX(
            p.standing ? (i<2?-.65:0) : i < 2
              ? -0.85
              : -1.0 + Math.sin(p.phase + (i === 2 ? 0 : Math.PI)) * 0.28
          )
      }
    }
  }
}
