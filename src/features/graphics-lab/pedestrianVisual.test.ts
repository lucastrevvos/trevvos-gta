import { expect, test, vi } from 'vitest'
import {
  BoxGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera
} from 'three'
import { createPedestrianVisual } from './pedestrianVisual'
import type { Pedestrian } from './pedestrians'

test('bounded instanced people share batches, vary appearance, animate idle and release private resources once', () => {
  const template = new Group(),
    body = new Group(),
    geometry = new BoxGeometry(0.4, 1, 0.2),
    material = new MeshStandardMaterial({ name: 'jacket' })
  body.name = 'body'
  body.add(new Mesh(geometry, material))
  template.add(body)
  const disposeGeometry = vi.spyOn(geometry, 'dispose'),
    disposeMaterial = vi.spyOn(material, 'dispose')
  const visual = createPedestrianVisual(template)
  const camera = new PerspectiveCamera(58, 1, 0.1, 200)
  camera.position.set(0, 3, 10)
  camera.lookAt(0, 1, 0)
  const agent: Pedestrian = {
    id: 'a',
    x: 0,
    y: 0,
    z: 0,
    heading: 0,
    speed: 0,
    distance: 0,
    height: 1.75,
    width: 1,
    variant: 0,
    pace: 1,
    fade: 1,
    state: 'observing',
    route: [],
    anchor: '',
    goal: '',
    previousGoal: '',
    visit: '',
    purpose: '',
    decisionAt: 0,
    until: 5,
    stuck: 0,
    leg: { x: 0, z: 0 }
  }
  const people = [agent, { ...agent, id: 'b', x: 2, variant: 2 }]
  visual.update(people, camera, 0.1, 'balanced')
  const batch = visual.root.children[0] as InstancedMesh
  expect(batch.count).toBe(2)
  expect(visual.snapshot().batches).toBe(1)
  expect(visual.snapshot().mixers).toBe(0)
  const first = new Matrix4()
  batch.getMatrixAt(0, first)
  visual.update(people, camera, 0.2, 'balanced')
  const second = new Matrix4()
  batch.getMatrixAt(0, second)
  expect(second.elements[13]).not.toBe(first.elements[13])
  expect(batch.instanceColor!.array.slice(0, 3)).not.toEqual(
    batch.instanceColor!.array.slice(3, 6)
  )
  const privateGeometry = vi.spyOn(batch.geometry, 'dispose')
  const depth = vi.spyOn(batch.customDepthMaterial!, 'dispose')
  visual.dispose()
  visual.dispose()
  expect(privateGeometry).toHaveBeenCalledTimes(1)
  expect(depth).toHaveBeenCalledTimes(1)
  expect(disposeGeometry).toHaveBeenCalledTimes(1)
  expect(disposeMaterial).toHaveBeenCalledTimes(1)
  expect(visual.root.children).toHaveLength(0)
})
