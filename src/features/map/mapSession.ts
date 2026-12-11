import { Map, NavigationControl, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { MAP_LOAD_TIMEOUT_MS, type MapView } from './mapConfig'
import { createUrbanStyle } from './urbanStyle'
import { attach3D, type Map3DCallbacks } from './map3dSession'
import { isTerrainError, renderProfile } from './terrain'
import type { MapEventType } from 'maplibre-gl'
import { attachCharacter } from './character/characterSession'
import type { CharacterCallbacks } from './character/characterConfig'

setWorkerUrl(workerUrl)

export type MapStatus = 'loading' | 'ready' | 'error'

interface MapCallbacks extends Map3DCallbacks, CharacterCallbacks {
  onStatus: (status: MapStatus) => void
  onView: (view: MapView) => void
}

// Uma sessão possui todos os recursos de uma montagem, inclusive se o setup falhar.
export function mountMap(container: HTMLDivElement, view: MapView, callbacks: MapCallbacks) {
  let map: Map | undefined
  let disposed = false
  let failed = false
  let timeout: ReturnType<typeof setTimeout> | undefined
  let dispose3D: (() => void) | undefined
  let disposeCharacter: (() => void) | undefined

  const onError = (event?: MapEventType['error']) => {
    if (disposed || isTerrainError(event)) return
    failed = true
    clearTimeout(timeout)
    callbacks.onStatus('error')
  }
  let lastFollowView = -Infinity
  const onView = (event?: MapEventType['moveend']) => {
    if (disposed || !map) return
    if (event && 'trevvosFollow' in event && event.trevvosFollow === true) {
      const now = performance.now()
      if (now - lastFollowView < 100) return
      lastFollowView = now
    }
    const center = map.getCenter()
    callbacks.onView({
      longitude: center.lng, latitude: center.lat,
      zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch(),
    })
  }
  const onLoad = () => {
    if (disposed) return
    clearTimeout(timeout)
    onView()
    // load pode ocorrer com tiles em erro; o aviso só é removido no retry.
    if (!failed) callbacks.onStatus('ready')
  }
  const dispose = () => {
    if (disposed) return
    disposed = true
    clearTimeout(timeout)
    disposeCharacter?.()
    dispose3D?.()
    if (map) {
      map.off('load', onLoad)
      map.off('error', onError)
      map.off('moveend', onView)
      map.remove()
    }
    container.replaceChildren()
  }

  try {
    const profile = renderProfile(window.innerWidth, window.devicePixelRatio || 1,
      window.matchMedia?.('(pointer: coarse)').matches ?? false)
    map = new Map({
      container, style: createUrbanStyle(),
      center: [view.longitude, view.latitude], zoom: view.zoom, bearing: view.bearing,
      pitch: 0, maxPitch: 0, minZoom: 2, maxZoom: 22,
      pixelRatio: profile.pixelRatio, maxTileCacheSize: profile.maxTileCacheSize,
      maxTileCacheZoomLevels: 2,
      attributionControl: false, // Atribuição persistente no componente, inclusive em falhas.
      keyboard: true, dragPan: true, dragRotate: true, touchZoomRotate: true,
      locale: {
        'Map.Title': 'Mapa geográfico interativo',
        'NavigationControl.ZoomIn': 'Aproximar',
        'NavigationControl.ZoomOut': 'Afastar',
        'NavigationControl.ResetBearing': 'Restaurar norte',
      },
    })
    map.on('error', onError)
    map.on('load', onLoad)
    map.on('moveend', onView)
    map.addControl(new NavigationControl({ showZoom: true, showCompass: true, visualizePitch: true }), 'top-right')
    dispose3D = attach3D(map, callbacks, profile)
    disposeCharacter = attachCharacter(map, callbacks, profile.maxPitch)
    timeout = setTimeout(onError, MAP_LOAD_TIMEOUT_MS)
  } catch {
    dispose()
    callbacks.onStatus('error')
  }

  return dispose
}
