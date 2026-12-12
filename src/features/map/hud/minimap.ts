import { MercatorCoordinate, type GeoJSONFeature, type Map as LibreMap, type MapSourceDataEvent } from 'maplibre-gl'
import { CHARACTER_CONFIG } from '../character/characterConfig'
import { MOVEMENT_CONFIG } from '../character/characterMotion'

export const MINIMAP = { spanMeters: 120, radiusMeters: 160, maxPaths: 80, maxPoints: 1600, maxSegments: 4000 } as const
const origin = MercatorCoordinate.fromLngLat([CHARACTER_CONFIG.longitude, CHARACTER_CONFIG.latitude])
const unit = origin.meterInMercatorCoordinateUnits()
export function minimapPoint(longitude: number, latitude: number) {
  const point = MercatorCoordinate.fromLngLat([longitude, latitude])
  return { x: (point.x - origin.x) / unit, y: (point.y - origin.y) / unit }
}
const { west, east, south, north } = MOVEMENT_CONFIG.bounds
const nw = minimapPoint(west, north)
const se = minimapPoint(east, south)
export const MINIMAP_BOUNDS = { x: nw.x, y: nw.y, width: se.x - nw.x, height: se.y - nw.y }

export function compassDirection(heading: number) {
  return ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'][Math.round(((heading % 360 + 360) % 360) / 45) % 8]
}

export function minimapRoads(features: Pick<GeoJSONFeature, 'geometry'>[]) {
  const paths = new Set<string>()
  let points = 0
  let examined = 0
  for (const { geometry } of features) {
    const lines = geometry.type === 'LineString' ? [geometry.coordinates] : geometry.type === 'MultiLineString' ? geometry.coordinates : []
    for (const line of lines) {
      if (paths.size >= MINIMAP.maxPaths || points >= MINIMAP.maxPoints) return [...paths]
      // Seleção por segmentos conserva vias que cruzam a área sem vértices internos.
      const segments: string[] = []
      for (let i = 1; i < line.length && points < MINIMAP.maxPoints; i++) {
        if (++examined > MINIMAP.maxSegments) return [...paths]
        const a = minimapPoint(line[i - 1][0], line[i - 1][1])
        const b = minimapPoint(line[i][0], line[i][1])
        const r = MINIMAP.radiusMeters
        if (Math.min(a.x, b.x) > r || Math.max(a.x, b.x) < -r || Math.min(a.y, b.y) > r || Math.max(a.y, b.y) < -r) continue
        const path = `M${a.x.toFixed(1)},${a.y.toFixed(1)}L${b.x.toFixed(1)},${b.y.toFixed(1)}`
        segments.push(path)
        points += 2
      }
      if (segments.length) paths.add(segments.join(''))
    }
  }
  return [...paths]
}

// Reutiliza somente tiles já carregados pelo mapa principal; não cria mapa/canvas/fetch.
export function attachMinimap(map: LibreMap, publish: (paths: string[]) => void) {
  let disposed = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let previous = ''
  function refresh() {
    timer = undefined
    if (disposed) return
    try {
      const paths = minimapRoads(map.querySourceFeatures('city', { sourceLayer: 'transportation' }))
      const key = paths.join(' ')
      if (key !== previous) { previous = key; publish(paths) }
    } catch { /* Fonte ainda não disponível: o HUD mantém área/avatar e indica falta de vias. */ }
  }
  function schedule(event?: MapSourceDataEvent) {
    if (event?.sourceId && event.sourceId !== 'city') return
    if (!disposed && timer === undefined) timer = setTimeout(refresh, 1000)
  }
  const onLoad = () => schedule()
  map.on('load', onLoad)
  map.on('sourcedata', schedule)
  schedule()
  return () => {
    disposed = true
    clearTimeout(timer)
    map.off('load', onLoad)
    map.off('sourcedata', schedule)
  }
}
