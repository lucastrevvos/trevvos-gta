import {
  CylinderGeometry,
  Group,
  MeshStandardMaterial,
  Quaternion,
  TorusGeometry,
  Vector3
} from 'three'
import { UrbanBatch } from './urbanGeometry'
import type { BicycleState } from './bicycle'

// Original Trevvos procedural mesh, MIT. Metres, forward -Z; no external assets.
export function createBicycleVisual() {
  const model = new Group(),
    chassis = new Group(),
    front = new Group(),
    rear = new Group(),
    steering = new Group(),
    crank = new Group()
  model.name = 'Trevvos city bicycle · original MIT'
  model.userData = {
    author: 'Trevvos contributors',
    license: 'MIT',
    original: true,
    units: 'metres'
  }
  model.add(chassis)
  const paint = new MeshStandardMaterial({
      color: '#27a6a0',
      metalness: 0.55,
      roughness: 0.32
    }),
    metal = new MeshStandardMaterial({
      color: '#bcc6c8',
      metalness: 0.85,
      roughness: 0.27
    }),
    rubber = new MeshStandardMaterial({
      color: '#20272a',
      roughness: 0.92
    }),
    seat = new MeshStandardMaterial({ color: '#493c30', roughness: 0.85 })
  const frame = new UrbanBatch()
  function tube(
    batch: UrbanBatch,
    a: number[],
    b: number[],
    radius: number,
    material = paint
  ) {
    const start = new Vector3(...a),
      end = new Vector3(...b),
      delta = end.clone().sub(start),
      geometry = new CylinderGeometry(radius, radius, delta.length(), 8)
    geometry.applyQuaternion(
      new Quaternion().setFromUnitVectors(
        new Vector3(0, 1, 0),
        delta.normalize()
      )
    )
    const center = start.add(end).multiplyScalar(0.5)
    batch.add(geometry, material, center.x, center.y, center.z)
  }
  const rearAxle = [0, 0.35, 0.58],
    bottom = [0, 0.43, 0.08],
    saddle = [0, 0.94, 0.12],
    head = [0, 0.92, -0.47]
  for (const [a, b] of [
    [rearAxle, bottom],
    [bottom, saddle],
    [saddle, rearAxle],
    [saddle, head],
    [head, bottom]
  ])
    tube(frame, a, b, 0.024)
  tube(frame, saddle, [0, 1.02, 0.13], 0.016, metal)
  frame.box(seat, 0, 1.02, 0.12, 0.2, 0.065, 0.29)
  frame.finish(chassis, 'Quadro · tubos originais')
  function wheel(group: Group) {
    const batch = new UrbanBatch(),
      tire = new TorusGeometry(0.315, 0.035, 6, 32)
    tire.rotateY(Math.PI / 2)
    batch.add(tire, rubber)
    const rim = new TorusGeometry(0.29, 0.012, 4, 32)
    rim.rotateY(Math.PI / 2)
    batch.add(rim, metal)
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      tube(
        batch,
        [0, 0, 0],
        [0, Math.cos(a) * 0.29, Math.sin(a) * 0.29],
        0.004,
        metal
      )
    }
    tube(batch, [-0.1, 0, 0], [0.1, 0, 0], 0.025, metal)
    batch.finish(group, 'Roda · aro, pneu e raios')
  }
  wheel(front)
  wheel(rear)
  rear.position.set(0, 0.35, 0.58)
  chassis.add(rear)
  steering.position.set(0, 0.35, -0.58)
  steering.add(front)
  chassis.add(steering)
  const fork = new UrbanBatch()
  for (const side of [-1, 1])
    tube(fork, [side * 0.07, 0, 0], [side * 0.07, 0.57, 0.11], 0.016, metal)
  tube(fork, [0, 0.57, 0.11], [0, 0.78, 0.18], 0.018, metal)
  tube(fork, [-0.31, 0.78, 0.18], [0.31, 0.78, 0.18], 0.018, metal)
  for (const side of [-1, 1])
    tube(
      fork,
      [side * 0.23, 0.78, 0.18],
      [side * 0.34, 0.78, 0.18],
      0.025,
      rubber
    )
  fork.finish(steering, 'Garfo e guidão')
  const pedals = new UrbanBatch()
  crank.position.set(0, 0.43, 0.08)
  for (const side of [-1, 1]) {
    tube(
      pedals,
      [side * 0.12, 0, 0],
      [side * 0.12, 0.17 * side, 0],
      0.012,
      metal
    )
    pedals.box(rubber, side * 0.2, side * 0.17, 0, 0.16, 0.035, 0.09)
  }
  pedals.finish(crank, 'Pedivela e pedais')
  chassis.add(crank)
  model.updateMatrixWorld(true)
  return {
    model,
    update(b: BicycleState, riding: boolean) {
      model.position.set(b.x, b.y, b.z)
      model.rotation.y = -b.heading
      chassis.rotation.set(b.pitch, 0, riding ? b.lean : 0)
      steering.rotation.y = -b.steer
      front.rotation.x = -b.wheelAngle
      rear.rotation.x = -b.wheelAngle
      crank.rotation.x = -b.pedalPhase
    }
  }
}
