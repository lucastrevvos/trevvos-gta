import {
  BoxGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Vector3
} from 'three'
import { expect, test } from 'vitest'
import { createCharacterAnimation } from '../../shared/avatarAnimation'
import { createThirdPersonCamera } from './camera'
import { createPlayer } from './player'

test('câmera de perspectiva orbita em metros e acompanha com amortecimento', () => {
  const camera = new PerspectiveCamera(),
    ground = () => 0,
    player = createPlayer(ground),
    orbit = { yaw: 0, pitch: 0.35, distance: 5.6 }
  const update = createThirdPersonCamera(camera, [], ground)
  update(player, orbit, 1 / 60)
  const original = camera.position.clone()
  player.x = 2
  update(player, orbit, 1 / 60)
  expect(camera.position.x).toBeGreaterThan(0)
  expect(camera.position.x).toBeLessThan(0.5)
  for (let i = 0; i < 120; i++) update(player, orbit, 1 / 60)
  expect(camera.position.x).toBeCloseTo(2, 3)
  expect(camera.position.z).toBeCloseTo(original.z)
  orbit.yaw = -Math.PI / 2
  for (let i = 0; i < 120; i++) update(player, orbit, 1 / 60)
  expect(camera.position.x).toBeLessThan(-3)
  expect(camera.position.z).toBeCloseTo(0, 3)
  expect(camera.getWorldDirection(new Vector3()).y).toBeLessThan(0)
})
test('câmera contrai antes de obstáculo e permanece acima do solo', () => {
  const camera = new PerspectiveCamera(),
    wall = new Mesh(new BoxGeometry(4, 4, 0.3), new MeshBasicMaterial())
  wall.position.set(0, 2, 2)
  wall.updateMatrixWorld(true)
  const ground = () => 0,
    player = createPlayer(ground)
  createThirdPersonCamera(camera, [wall], ground)(
    player,
    { yaw: 0, pitch: 0.3, distance: 6 },
    1 / 60
  )
  expect(camera.position.z).toBeLessThan(1.85)
  expect(camera.position.y).toBeGreaterThanOrEqual(0.5)
  wall.geometry.dispose()
  wall.material.dispose()
})
test('animação original distingue idle/walk/run e mantém membros em oposição', () => {
  const model = new Group()
  for (const name of ['arm_left', 'arm_right', 'leg_left', 'leg_right']) {
    const joint = new Group()
    joint.name = name
    model.add(joint)
  }
  const animate = createCharacterAnimation(model)
  animate({ animation: 'walk', distanceMeters: 0.3 })
  const walk = model.children[2].rotation.x
  animate({ animation: 'run', distanceMeters: 0.3 })
  expect(Math.abs(model.children[2].rotation.x)).toBeGreaterThan(Math.abs(walk))
  expect(
    model.children[2].rotation.x * model.children[3].rotation.x
  ).toBeLessThan(0)
  animate({ animation: 'idle', distanceMeters: 0.3 })
  expect(
    model.children.every((joint) => Math.abs(joint.rotation.x) < 1e-10)
  ).toBe(true)
})
