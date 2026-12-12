export interface GeoPosition {
  longitude: number
  latitude: number
  altitude: number
}
export interface LocalPosition {
  x: number
  y: number
  z: number
}

// WGS84 tangent approximation for this ~420 m slice: +X east, +Y up, -Z north.
// Heights retain the DEM's vertical reference; no claim of ellipsoidal/geoid conversion.
export function createCoordinateSystem(origin: GeoPosition) {
  if (
    ![origin.longitude, origin.latitude, origin.altitude].every(
      Number.isFinite
    ) ||
    Math.abs(origin.latitude) >= 85
  )
    throw new Error('Origem geográfica inválida')
  const rad = Math.PI / 180
  const sin = Math.sin(origin.latitude * rad)
  const e2 = 6.69437999014e-3
  const d = Math.sqrt(1 - e2 * sin * sin)
  const eastScale = (6378137 / d) * Math.cos(origin.latitude * rad) * rad
  const northScale = ((6378137 * (1 - e2)) / (d * d * d)) * rad
  return {
    origin,
    toLocal(point: GeoPosition): LocalPosition {
      if (
        ![point.longitude, point.latitude, point.altitude].every(
          Number.isFinite
        )
      )
        throw new Error('Coordenada inválida')
      return {
        x: (point.longitude - origin.longitude) * eastScale,
        y: point.altitude - origin.altitude,
        z: -(point.latitude - origin.latitude) * northScale
      }
    },
    toGeo(point: LocalPosition): GeoPosition {
      if (![point.x, point.y, point.z].every(Number.isFinite))
        throw new Error('Posição local inválida')
      return {
        longitude: origin.longitude + point.x / eastScale,
        latitude: origin.latitude - point.z / northScale,
        altitude: origin.altitude + point.y
      }
    }
  }
}
export type CoordinateSystem = ReturnType<typeof createCoordinateSystem>
