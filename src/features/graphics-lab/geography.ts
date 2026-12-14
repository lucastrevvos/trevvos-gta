import { createCoordinateSystem, type CoordinateSystem } from './coordinates'

export type Coordinate = [number, number]
export type GeoGeometry =
  | { type: 'Point'; coordinates: Coordinate }
  | { type: 'LineString'; coordinates: Coordinate[] }
  | { type: 'Polygon'; coordinates: Coordinate[][] }
export interface GeoEntity {
  id: string
  version: number
  tags: Record<string, string>
  geometry: GeoGeometry
}
export interface Geography {
  schema: number
  origin: Coordinate
  bbox: [number, number, number, number]
  capturedAt: string
  source: string
  license: string
  features: GeoEntity[]
}
export interface ElevationData {
  size: number
  bbox: [number, number, number, number]
  values: number[]
  originAltitude: number
  source: string
}
export interface Point {
  x: number
  z: number
}
export interface Bounds {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}
export interface LabData {
  coast?: import('./coast').CoastalMask
  geography: Geography
  elevation: ElevationData
  coordinates: CoordinateSystem
  bounds: Bounds
  ground: (x: number, z: number) => number
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
function coordinate(value: unknown): value is Coordinate {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    value.every((n) => typeof n === 'number' && Number.isFinite(n))
  )
}
function bbox(value: unknown): value is [number, number, number, number] {
  return (
    Array.isArray(value) &&
    value.length === 4 &&
    value.every((n) => typeof n === 'number' && Number.isFinite(n)) &&
    value[0] < value[2] &&
    value[1] < value[3]
  )
}
function entity(value: unknown): value is GeoEntity {
  if (
    !record(value) ||
    typeof value.id !== 'string' ||
    typeof value.version !== 'number' ||
    !record(value.tags) ||
    !Object.values(value.tags).every((v) => typeof v === 'string') ||
    !record(value.geometry)
  )
    return false
  const { type, coordinates } = value.geometry
  return type === 'Point'
    ? coordinate(coordinates)
    : Array.isArray(coordinates) &&
        (type === 'LineString'
          ? coordinates.length > 1 && coordinates.every(coordinate)
          : type === 'Polygon' &&
            coordinates.length > 0 &&
            coordinates.every(
              (ring) =>
                Array.isArray(ring) &&
                ring.length >= 4 &&
                ring.every(coordinate)
            ))
}
export function parseGeography(value: unknown): Geography {
  if (
    !record(value) ||
    value.schema !== 1 ||
    !coordinate(value.origin) ||
    !bbox(value.bbox) ||
    typeof value.capturedAt !== 'string' ||
    typeof value.source !== 'string' ||
    value.license !== 'ODbL-1.0' ||
    !Array.isArray(value.features) ||
    !value.features.every(entity)
  )
    throw new Error('Extrato geográfico inválido')
  return value as unknown as Geography
}
export function parseElevation(value: unknown): ElevationData {
  if (
    !record(value) ||
    !bbox(value.bbox) ||
    typeof value.size !== 'number' ||
    !Number.isInteger(value.size) ||
    value.size < 2 ||
    value.size > 257 ||
    !Array.isArray(value.values) ||
    value.values.length !== value.size ** 2 ||
    !value.values.every((n) => typeof n === 'number' && Number.isFinite(n)) ||
    typeof value.originAltitude !== 'number' ||
    !Number.isFinite(value.originAltitude) ||
    typeof value.source !== 'string'
  )
    throw new Error('Elevação inválida')
  return value as unknown as ElevationData
}
export function sampleElevation(
  data: ElevationData,
  longitude: number,
  latitude: number
) {
  const {
    size,
    bbox: [west, south, east, north],
    values
  } = data
  const x = Math.max(
    0,
    Math.min(size - 1, ((longitude - west) / (east - west)) * (size - 1))
  )
  const y = Math.max(
    0,
    Math.min(size - 1, ((latitude - south) / (north - south)) * (size - 1))
  )
  const col = Math.min(size - 2, Math.floor(x)),
    row = Math.min(size - 2, Math.floor(y))
  const fx = x - col,
    fy = y - row
  return (
    (values[row * size + col] * (1 - fx) + values[row * size + col + 1] * fx) *
      (1 - fy) +
    (values[(row + 1) * size + col] * (1 - fx) +
      values[(row + 1) * size + col + 1] * fx) *
      fy
  )
}
export function createLabData(
  geography: Geography,
  elevation: ElevationData
): LabData {
  if (
    geography.bbox.some(
      (value, index) => Math.abs(value - elevation.bbox[index]) > 1e-8
    )
  )
    throw new Error('Recortes geográficos incompatíveis')
  const coordinates = createCoordinateSystem({
    longitude: geography.origin[0],
    latitude: geography.origin[1],
    altitude: elevation.originAltitude
  })
  const [west, south, east, north] = geography.bbox
  const nw = coordinates.toLocal({
    longitude: west,
    latitude: north,
    altitude: 0
  })
  const se = coordinates.toLocal({
    longitude: east,
    latitude: south,
    altitude: 0
  })
  return {
    geography,
    elevation,
    coordinates,
    bounds: { minX: nw.x, maxX: se.x, minZ: nw.z, maxZ: se.z },
    ground(x, z) {
      const geo = coordinates.toGeo({ x, y: 0, z })
      return (
        sampleElevation(elevation, geo.longitude, geo.latitude) -
        elevation.originAltitude
      )
    }
  }
}
export async function loadLabData(signal: AbortSignal) {
  const [geography, elevation] = await Promise.all(
    ['praca-xv.json', 'terrain.json'].map(async (file) => {
      const response = await fetch(`/data/graphics-lab/${file}`, {
        signal,
        credentials: 'same-origin'
      })
      if (!response.ok) throw new Error('Dados geográficos indisponíveis')
      return response.json() as Promise<unknown>
    })
  )
  return createLabData(parseGeography(geography), parseElevation(elevation))
}
export function localPoints(data: LabData, points: Coordinate[]): Point[] {
  return points.map(([longitude, latitude]) =>
    data.coordinates.toLocal({ longitude, latitude, altitude: 0 })
  )
}
export function buildingHeight(tags: Record<string, string>) {
  const raw = Number.parseFloat(tags.height ?? '')
  if (Number.isFinite(raw) && raw > 0 && raw <= 200)
    return { meters: raw, source: 'height OSM (não verificada)' }
  const levels = Number.parseFloat(tags['building:levels'] ?? '')
  if (Number.isFinite(levels) && levels > 0 && levels < 60)
    return { meters: levels * 3, source: 'estimativa: pavimentos OSM × 3 m' }
  return {
    meters: tags.building === 'cathedral' ? 20 : 9,
    source: 'estimativa local, altura ausente'
  }
}
