import { Matrix4, Vector3 } from 'three'
import { MercatorCoordinate } from 'maplibre-gl'
import type { CharacterConfig } from './characterConfig'
export {
  normalizeCharacter,
  disposeCharacter
} from '../../../shared/avatarAsset'

export function characterMatrix(
  config: CharacterConfig,
  elevation: number
): Matrix4 {
  const coordinate = MercatorCoordinate.fromLngLat(
    [config.longitude, config.latitude],
    elevation + config.footOffsetMeters
  )
  const meters = coordinate.meterInMercatorCoordinateUnits()
  return new Matrix4()
    .makeTranslation(coordinate.x, coordinate.y, coordinate.z)
    .scale(new Vector3(meters, -meters, meters))
    .multiply(new Matrix4().makeRotationX(Math.PI / 2))
    .multiply(
      new Matrix4().makeRotationY(
        Math.PI - (config.headingDegrees * Math.PI) / 180
      )
    )
}
