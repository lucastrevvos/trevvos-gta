import {
  BufferGeometry,
  InstancedMesh,
  Line,
  Material,
  Mesh,
  Object3D,
  Texture
} from 'three'
import type { createMaterials } from './materials'

export type WorldMaterials = ReturnType<typeof createMaterials>
export function paletteMaterials(palette: WorldMaterials) {
  return Object.values(palette).flat()
}
export function disposePalette(palette: WorldMaterials) {
  const textures = new Set<Texture>()
  for (const material of paletteMaterials(palette)) {
    for (const value of Object.values(material))
      if (value instanceof Texture) textures.add(value)
    material.dispose()
  }
  for (const texture of textures) texture.dispose()
}
export function regionResources(
  root: Object3D,
  privateMaterials: Iterable<Material>,
  palette: WorldMaterials
) {
  const borrowed = new Set<Material>(paletteMaterials(palette)),
    geometries = new Set<BufferGeometry>(),
    materials = new Set<Material>(),
    borrowedTextures = new Set<Texture>()
  for (const material of borrowed)
    for (const value of Object.values(material))
      if (value instanceof Texture) borrowedTextures.add(value)
  function ownGeometry(geometry: BufferGeometry) {
    if (geometries.has(geometry)) return
    geometries.add(geometry)
    const retired = () => {
      geometries.delete(geometry)
      geometry.removeEventListener('dispose', retired)
    }
    geometry.addEventListener('dispose', retired)
  }
  function ownMaterial(material: Material) {
    if (borrowed.has(material) || materials.has(material)) return
    materials.add(material)
    const retired = () => {
      materials.delete(material)
      material.removeEventListener('dispose', retired)
    }
    material.addEventListener('dispose', retired)
  }
  for (const material of privateMaterials) ownMaterial(material)
  function collect() {
    root.traverse((object) => {
      if (object instanceof Mesh || object instanceof Line) {
        ownGeometry(object.geometry)
        for (const material of Array.isArray(object.material)
          ? object.material
          : [object.material])
          ownMaterial(material)
      }
    })
  }
  collect()
  let bytes = 0
  root.traverse((object) => {
    if (object instanceof InstancedMesh)
      bytes +=
        object.instanceMatrix.array.byteLength +
        (object.instanceColor?.array.byteLength ?? 0)
  })
  for (const geometry of geometries) {
    for (const attribute of Object.values(geometry.attributes))
      bytes += attribute.array.byteLength
    bytes += geometry.index?.array.byteLength ?? 0
  }
  let disposed = false
  return {
    bytes,
    dispose() {
      if (disposed) return
      disposed = true
      collect()
      root.removeFromParent()
      root.traverse((object) => {
        if (object instanceof InstancedMesh) object.dispose()
      })
      const textures = new Set<Texture>()
      for (const geometry of geometries) geometry.dispose()
      for (const material of materials)
        if (!borrowed.has(material)) {
          for (const value of Object.values(material))
            if (value instanceof Texture && !borrowedTextures.has(value))
              textures.add(value)
          material.dispose()
        }
      for (const texture of textures) texture.dispose()
      root.clear()
    }
  }
}
