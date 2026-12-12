import {
  BoxGeometry,
  BufferGeometry,
  Group,
  InstancedMesh,
  Mesh
} from 'three'
import { expect, test, vi } from 'vitest'
import { createMaterials } from './materials'
import { disposePalette, regionResources } from './regionResources'
import { createLabData, parseElevation, parseGeography } from './geography'
import { createWorldAsync } from './world'

test('region lease deduplicates private geometry/materials and preserves borrowed maps until pool disposal', () => {
  const palette = createMaterials(),
    root = new Group(),
    geometry = new BoxGeometry(),
    fade = palette.trim.clone(),
    hidden = palette.trim.clone()
  root.add(
    new Mesh(geometry, palette.trim),
    new Mesh(geometry, fade),
    new InstancedMesh(geometry, palette.trim, 2)
  )
  const disposeGeometry = vi.spyOn(geometry, 'dispose'),
    disposeShared = vi.spyOn(palette.trim, 'dispose'),
    disposeFade = vi.spyOn(fade, 'dispose'),
    disposeHidden = vi.spyOn(hidden, 'dispose'),
    disposeTexture = vi.spyOn(palette.wall[0].map!, 'dispose')
  const lease = regionResources(root, [fade, hidden], palette)
  expect(lease.bytes).toBeGreaterThan(128)
  lease.dispose()
  lease.dispose()
  expect(disposeGeometry).toHaveBeenCalledTimes(1)
  expect(disposeFade).toHaveBeenCalledTimes(1)
  expect(disposeHidden).toHaveBeenCalledTimes(1)
  expect(disposeShared).not.toHaveBeenCalled()
  expect(disposeTexture).not.toHaveBeenCalled()
  disposePalette(palette)
  expect(disposeShared).toHaveBeenCalledTimes(1)
  expect(disposeTexture).toHaveBeenCalledTimes(1)
})
test('cancelled incremental generation releases its partial terrain and cannot return a world', async () => {
  const palette = createMaterials(),
    signal = new AbortController(),
    dispose = vi.spyOn(BufferGeometry.prototype, 'dispose'),
    shared = vi.spyOn(palette.trim, 'dispose')
  const data = createLabData(
    parseGeography({
      schema: 1,
      origin: [0, 0],
      bbox: [-0.001, -0.001, 0.001, 0.001],
      license: 'ODbL-1.0',
      source: 'fixture',
      capturedAt: 'fixture',
      features: Array.from({ length: 24 }, (_, i) => ({
        id: `node/${i}`,
        version: 1,
        tags: { natural: 'tree' },
        geometry: { type: 'Point', coordinates: [0, 0] }
      }))
    }),
    parseElevation({
      size: 2,
      bbox: [-0.001, -0.001, 0.001, 0.001],
      values: [0, 0, 0, 0],
      originAltitude: 0,
      source: 'fixture'
    })
  )
  const pending = createWorldAsync(
    data,
    true,
    { palette, regional: true },
    signal.signal
  )
  signal.abort()
  await expect(pending).rejects.toThrow()
  // No region palette was freed by partial generation; another region may use it.
  expect(
    dispose.mock.contexts.filter(
      (g) => g instanceof BufferGeometry && g.type === 'PlaneGeometry'
    )
  ).toHaveLength(1)
  expect(shared).not.toHaveBeenCalled()
  disposePalette(palette)
  expect(shared).toHaveBeenCalledTimes(1)
  dispose.mockRestore()
})
test('replaced entity visuals release their new resources without disposing retired buffers twice', () => {
  const palette = createMaterials(),
    root = new Group(),
    old = new BoxGeometry(),
    oldMaterial = palette.trim.clone()
  root.add(new Mesh(old, oldMaterial))
  const oldDispose = vi.spyOn(old, 'dispose'),
    oldMaterialDispose = vi.spyOn(oldMaterial, 'dispose')
  const lease = regionResources(root, [oldMaterial], palette)
  // Existing replaceBuildingVisual contract retires old geometry/LOD materials.
  old.dispose()
  oldMaterial.dispose()
  root.clear()
  const geometry = new BoxGeometry(),
    material = palette.trim.clone(),
    texture = palette.wall[0].map!.clone()
  material.map = texture
  root.add(new Mesh(geometry, material))
  const geometryDispose = vi.spyOn(geometry, 'dispose'),
    materialDispose = vi.spyOn(material, 'dispose'),
    textureDispose = vi.spyOn(texture, 'dispose')
  lease.dispose()
  expect(oldDispose).toHaveBeenCalledTimes(1)
  expect(oldMaterialDispose).toHaveBeenCalledTimes(1)
  expect(geometryDispose).toHaveBeenCalledTimes(1)
  expect(materialDispose).toHaveBeenCalledTimes(1)
  expect(textureDispose).toHaveBeenCalledTimes(1)
  disposePalette(palette)
})
