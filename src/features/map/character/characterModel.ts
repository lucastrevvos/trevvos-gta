import { Box3, BufferGeometry, Group, Material, Mesh, Texture, Vector3, type Object3D } from 'three'
import { MercatorCoordinate } from 'maplibre-gl'
import { Matrix4 } from 'three'
import type { CharacterConfig } from './characterConfig'

export function normalizeCharacter(model: Object3D, heightMeters: number): Group {
  const bounds = new Box3().setFromObject(model)
  const size = bounds.getSize(new Vector3())
  if (!Number.isFinite(size.y) || size.y <= 0 || !Number.isFinite(heightMeters) || heightMeters <= 0) {
    throw new Error('Modelo sem altura válida')
  }
  const center = bounds.getCenter(new Vector3())
  const wrapper = new Group()
  model.position.sub(new Vector3(center.x, bounds.min.y, center.z))
  wrapper.add(model)
  wrapper.scale.setScalar(heightMeters / size.y)
  return wrapper
}

export function characterMatrix(config: CharacterConfig, elevation: number): Matrix4 {
  const coordinate = MercatorCoordinate.fromLngLat([config.longitude, config.latitude], elevation + config.footOffsetMeters)
  const meters = coordinate.meterInMercatorCoordinateUnits()
  return new Matrix4().makeTranslation(coordinate.x, coordinate.y, coordinate.z)
    .scale(new Vector3(meters, -meters, meters))
    .multiply(new Matrix4().makeRotationX(Math.PI / 2))
    .multiply(new Matrix4().makeRotationY(Math.PI - config.headingDegrees * Math.PI / 180))
}

export function disposeCharacter(model: Object3D) {
  const geometries = new Set<BufferGeometry>()
  const materials = new Set<Material>()
  const textures = new Set<Texture>()
  const images = new Set<unknown>()
  model.traverse((object) => {
    if (!(object instanceof Mesh)) return
    geometries.add(object.geometry)
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      materials.add(material)
      for (const value of Object.values(material)) if (value instanceof Texture) textures.add(value)
    }
  })
  for (const texture of textures) {
    const data: unknown = texture.source.data
    for (const image of Array.isArray(data) ? data : [data]) images.add(image)
    texture.dispose()
  }
  for (const image of images) {
    if (image && typeof image === 'object' && 'close' in image && typeof image.close === 'function') image.close()
  }
  for (const material of materials) material.dispose()
  for (const geometry of geometries) geometry.dispose()
  model.removeFromParent()
  model.clear()
}
