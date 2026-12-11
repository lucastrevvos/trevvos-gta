import type { Map, MapEventType, MapMouseEvent } from 'maplibre-gl'
import { BUILDINGS_LAYER_ID, BUILDINGS_MIN_ZOOM, resolveBuildingHeight, type BuildingHeight } from './buildings3d'
import { MAP_LOAD_TIMEOUT_MS } from './mapConfig'
import { createTerrainSource, isTerrainError, TERRAIN_SOURCE_ID, type renderProfile } from './terrain'

export type MapMode = '2d' | '3d'
export type BuildingCoverage = 'off' | 'loading' | 'available' | 'empty' | 'zoom' | 'unavailable'
export interface TerrainState {
  status: 'off' | 'loading' | 'ready' | 'unavailable'
  elevation: number | null
}
export interface Map3DControls {
  setMode: (mode: MapMode) => boolean
  setPitch: (pitch: number) => void
  setTerrain: (enabled: boolean) => void
}
export interface Map3DCallbacks {
  onController?: (controller: Map3DControls | null) => void
  onCoverage?: (coverage: BuildingCoverage) => void
  onTerrain?: (terrain: TerrainState) => void
  onBuilding?: (building: BuildingHeight | null) => void
}

export function attach3D(map: Map, callbacks: Map3DCallbacks, profile: ReturnType<typeof renderProfile>) {
  let disposed = false
  let loaded = false
  let mode: MapMode = '2d'
  let terrainEnabled = false
  let terrainSourceAdded = false
  let terrainTimeout: ReturnType<typeof setTimeout> | undefined

  function stopTerrain(status: TerrainState['status']) {
    terrainEnabled = false
    clearTimeout(terrainTimeout)
    map.setTerrain(null)
    if (terrainSourceAdded) {
      terrainSourceAdded = false
      map.removeSource(TERRAIN_SOURCE_ID)
    }
    if (!disposed) callbacks.onTerrain?.({ status, elevation: null })
  }

  function inspect() {
    if (disposed || !loaded || mode !== '3d') return
    try {
      callbacks.onCoverage?.(map.getZoom() < BUILDINGS_MIN_ZOOM ? 'zoom' :
        map.queryRenderedFeatures(undefined, { layers: [BUILDINGS_LAYER_ID] }).length ? 'available' : 'empty')
    } catch {
      // Uma camada 3D indisponível não impede a navegação do mapa base.
      callbacks.onCoverage?.('unavailable')
    }
    if (terrainEnabled) {
      const elevation = map.queryTerrainElevation(map.getCenter())
      if (elevation === null || !Number.isFinite(elevation)) {
        stopTerrain('unavailable')
      } else {
        clearTimeout(terrainTimeout)
        callbacks.onTerrain?.({ status: 'ready', elevation })
      }
    }
  }

  const controls: Map3DControls = {
    setMode(next) {
      if (disposed || !loaded) return false
      mode = next
      callbacks.onBuilding?.(null)
      if (next === '2d' && terrainEnabled) stopTerrain('off')
      map.setLayoutProperty(BUILDINGS_LAYER_ID, 'visibility', next === '3d' ? 'visible' : 'none')
      map.setMaxPitch(next === '3d' ? profile.maxPitch : 0)
      map.easeTo({
        pitch: next === '3d' ? profile.initialPitch : 0,
        zoom: next === '3d' ? Math.max(map.getZoom(), 16) : map.getZoom(),
        ...(next === '2d' ? { padding: { top: 0, bottom: 0, left: 0, right: 0 } } : {}),
        duration: 350,
      })
      callbacks.onCoverage?.(next === '3d' ? 'loading' : 'off')
      return true
    },
    setPitch(pitch) {
      if (disposed || !loaded || mode !== '3d') return
      map.setPitch(Math.max(0, Math.min(profile.maxPitch, pitch)))
    },
    setTerrain(enabled) {
      if (disposed || !loaded || mode !== '3d') return
      if (!enabled) { stopTerrain('off'); return }
      if (terrainEnabled) return
      terrainEnabled = true
      callbacks.onTerrain?.({ status: 'loading', elevation: null })
      try {
        map.addSource(TERRAIN_SOURCE_ID, createTerrainSource())
        terrainSourceAdded = true
        map.setTerrain({ source: TERRAIN_SOURCE_ID, exaggeration: 1 })
        terrainTimeout = setTimeout(() => {
          if (!disposed && terrainEnabled) stopTerrain('unavailable')
        }, MAP_LOAD_TIMEOUT_MS)
      } catch {
        stopTerrain('unavailable')
      }
    },
  }
  const onLoad = () => { if (!disposed) loaded = true }
  const onError = (event: MapEventType['error']) => {
    if (!disposed && terrainEnabled && isTerrainError(event)) stopTerrain('unavailable')
  }
  const onClick = (event: MapMouseEvent) => {
    if (disposed || !loaded || mode !== '3d') return
    const feature = map.queryRenderedFeatures(event.point, { layers: [BUILDINGS_LAYER_ID] })[0]
    callbacks.onBuilding?.(feature ? resolveBuildingHeight(feature.properties) : null)
  }
  const onMoveStart = () => { if (!disposed) callbacks.onBuilding?.(null) }

  map.on('load', onLoad)
  map.on('idle', inspect)
  map.on('error', onError)
  map.on('click', onClick)
  map.on('movestart', onMoveStart)
  callbacks.onController?.(controls)

  return () => {
    if (disposed) return
    disposed = true
    clearTimeout(terrainTimeout)
    map.off('load', onLoad)
    map.off('idle', inspect)
    map.off('error', onError)
    map.off('click', onClick)
    map.off('movestart', onMoveStart)
    if (terrainEnabled) stopTerrain('off')
    callbacks.onController?.(null)
  }
}
