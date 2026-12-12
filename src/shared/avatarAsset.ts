import {
  Box3,
  BufferGeometry,
  Group,
  InstancedMesh,
  Line,
  Material,
  Mesh,
  Points,
  Skeleton,
  SkinnedMesh,
  Texture,
  Vector3,
  type Object3D
} from 'three'

export function normalizeCharacter(
  model: Object3D,
  heightMeters: number
): Group {
  const bounds = new Box3().setFromObject(model)
  const size = bounds.getSize(new Vector3())
  if (
    !Number.isFinite(size.y) ||
    size.y <= 0 ||
    !Number.isFinite(heightMeters) ||
    heightMeters <= 0
  )
    throw new Error('Modelo sem altura válida')
  const center = bounds.getCenter(new Vector3())
  const wrapper = new Group()
  model.position.sub(new Vector3(center.x, bounds.min.y, center.z))
  wrapper.add(model)
  wrapper.scale.setScalar(heightMeters / size.y)
  return wrapper
}
export function disposeCharacter(
  model: Object3D,
  extraMaterials: Material[] = []
) {
  const geometries = new Set<BufferGeometry>(),
    materials = new Set<Material>(extraMaterials),
    textures = new Set<Texture>(),
    images = new Set<unknown>()
  const skeletons = new Set<Skeleton>()
  model.traverse((object) => {
    if (
      !(object instanceof Mesh) &&
      !(object instanceof Line) &&
      !(object instanceof Points)
    )
      return
    if (object instanceof InstancedMesh) object.dispose()
    if (object instanceof SkinnedMesh) skeletons.add(object.skeleton)
    geometries.add(object.geometry)
    for (const material of Array.isArray(object.material)
      ? object.material
      : [object.material]) {
      materials.add(material)
    }
  })
  for (const material of materials)
    for (const value of Object.values(material))
      if (value instanceof Texture) textures.add(value)
  for (const texture of textures) {
    const data: unknown = texture.source.data
    for (const image of Array.isArray(data) ? data : [data]) images.add(image)
    texture.dispose()
  }
  for (const image of images)
    if (
      image &&
      typeof image === 'object' &&
      'close' in image &&
      typeof image.close === 'function'
    )
      image.close()
  for (const material of materials) material.dispose()
  for (const skeleton of skeletons) skeleton.dispose()
  for (const geometry of geometries) geometry.dispose()
  model.removeFromParent()
  model.clear()
}
