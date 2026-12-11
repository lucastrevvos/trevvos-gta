import type { RasterDEMSourceSpecification } from 'maplibre-gl'

export const TERRAIN_SOURCE_ID = 'ground-elevation'

export function isTerrainError(event: unknown): boolean {
  return typeof event === 'object' && event !== null && 'sourceId' in event && event.sourceId === TERRAIN_SOURCE_ID
}

export function createTerrainSource(): RasterDEMSourceSpecification {
  return {
    type: 'raster-dem',
    tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
    encoding: 'terrarium', tileSize: 256, minzoom: 0, maxzoom: 12,
    attribution: 'Mapzen Terrain Tiles — USGS, NOAA e demais provedores; /terrain-attribution.html',
  }
}

export function renderProfile(width: number, pixelRatio: number, coarsePointer: boolean) {
  const mobile = width < 640 || coarsePointer
  return {
    mobile,
    pixelRatio: Math.min(Math.max(pixelRatio, 1), mobile ? 1.25 : 2),
    maxPitch: mobile ? 50 : 60,
    initialPitch: mobile ? 45 : 55,
    maxTileCacheSize: mobile ? 64 : 128,
  }
}
