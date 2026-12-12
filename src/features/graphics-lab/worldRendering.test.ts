import { expect, test, vi } from 'vitest'
import {
  BoxGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Texture
} from 'three'
import { disposeCharacter } from '../../shared/avatarAsset'
import { WorldLod, partitionPavement } from './worldRendering'

test('LOD protege nível alto dos marcos e não duplica a representação distante', () => {
  const root = new Group(),
    material = new MeshStandardMaterial(),
    high = new Mesh(new BoxGeometry(), material),
    low = new Mesh(new BoxGeometry(), material),
    lod = new WorldLod()
  root.add(high, low)
  lod.add(high, low, 1, 12, 70, true)
  expect(high.visible).toBe(true)
  expect(low.visible).toBe(false)
  expect(lod.materials.size).toBe(0)
  disposeCharacter(root)
})
test('LOD transita gradualmente, usa tamanho aparente/histerese e preserva materiais compartilhados', () => {
  const texture = new Texture(),
    source = new MeshStandardMaterial({ map: texture }),
    root = new Group(),
    geometry = new BoxGeometry()
  const high = new Mesh(geometry, source),
    low = new Mesh(geometry, source),
    lod = new WorldLod(),
    camera = new PerspectiveCamera(58)
  root.add(high, low)
  lod.add(high, low, 1, 12, 70)
  camera.position.set(0, 0, 400)
  lod.update(camera, 800, 'balanced', 1 / 60)
  expect(high.visible).toBe(true)
  expect(low.visible).toBe(true)
  expect(high.material).not.toBe(source)
  expect(lod.stats().transitions).toBe(1)
  for (let i = 0; i < 120; i++) lod.update(camera, 800, 'balanced', 1 / 60)
  expect(high.visible).toBe(false)
  expect(low.visible).toBe(true)
  expect(low.material).toBe(source)
  camera.position.set(0, 0, 30)
  lod.update(camera, 800, 'high', 1 / 60)
  expect(high.visible).toBe(true)
  for (let i = 0; i < 120; i++) lod.update(camera, 800, 'high', 1 / 60)
  expect(low.visible).toBe(false)
  expect(high.material).toBe(source)
  expect(lod.stats().transitions).toBe(0)
  const release = vi.spyOn(texture, 'dispose'),
    geo = vi.spyOn(geometry, 'dispose')
  disposeCharacter(root, [source, ...lod.materials])
  expect(release).toHaveBeenCalledOnce()
  expect(geo).toHaveBeenCalledOnce()
})
test('partição preserva todos os atributos/triângulos e bounds conservadores em bordas', () => {
  const root = new Group(),
    material = new MeshStandardMaterial(),
    geometry = new BoxGeometry(100, 1, 100).toNonIndexed()
  const original = geometry.getAttribute('position').count
  const dispose = vi.spyOn(geometry, 'dispose')
  partitionPavement([geometry], material, root, 32)
  let vertices = 0
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return
    vertices += object.geometry.attributes.position.count
    expect(object.geometry.attributes.uv.count).toBe(
      object.geometry.attributes.position.count
    )
    expect(object.geometry.attributes.normal.count).toBe(
      object.geometry.attributes.position.count
    )
    expect(object.frustumCulled).toBe(true)
    expect(object.geometry.boundingSphere?.radius).toBeGreaterThan(0)
  })
  expect(vertices).toBe(original)
  expect(root.children.length).toBeGreaterThan(1)
  expect(dispose).toHaveBeenCalledOnce()
  disposeCharacter(root)
})
test('substituição de visual remove registro LOD e descarta materiais próprios uma vez', () => {
  const root = new Group(),
    source = new MeshStandardMaterial(),
    high = new Mesh(new BoxGeometry(), source),
    lod = new WorldLod()
  root.add(high)
  lod.add(high, null, 0.3, 8, 100)
  const spies = [...lod.materials].map((m) => vi.spyOn(m, 'dispose'))
  lod.release(root)
  lod.release(root)
  expect(lod.stats().lodNodes).toBe(0)
  expect(lod.materials.size).toBe(0)
  for (const spy of spies) expect(spy).toHaveBeenCalledOnce()
  // Geometry ownership belongs to the caller doing the replacement.
  high.geometry.dispose()
  source.dispose()
})
