import { Map, NavigationControl, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { MAP_LOAD_TIMEOUT_MS, type MapView } from './mapConfig'
import { createUrbanStyle } from './urbanStyle'

setWorkerUrl(workerUrl)

export type MapStatus = 'loading' | 'ready' | 'error'

interface MapCallbacks {
  onStatus: (status: MapStatus) => void
  onView: (view: MapView) => void
}

// Uma sessão possui todos os recursos de uma montagem, inclusive se o setup falhar.
export function mountMap(container: HTMLDivElement, view: MapView, callbacks: MapCallbacks) {
  let map: Map | undefined
  let disposed = false
  let failed = false
  let timeout: ReturnType<typeof setTimeout> | undefined

  const onError = () => {
    if (disposed) return
    failed = true
    clearTimeout(timeout)
    callbacks.onStatus('error')
  }
  const onView = () => {
    if (disposed || !map) return
    const center = map.getCenter()
    callbacks.onView({
      longitude: center.lng, latitude: center.lat,
      zoom: map.getZoom(), bearing: map.getBearing(),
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
    if (map) {
      map.off('load', onLoad)
      map.off('error', onError)
      map.off('moveend', onView)
      map.remove()
    }
    container.replaceChildren()
  }

  try {
    map = new Map({
      container, style: createUrbanStyle(),
      center: [view.longitude, view.latitude], zoom: view.zoom, bearing: view.bearing,
      pitch: 0, maxPitch: 0, minZoom: 2, maxZoom: 18,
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
    map.addControl(new NavigationControl({ showZoom: true, showCompass: true }), 'top-right')
    timeout = setTimeout(onError, MAP_LOAD_TIMEOUT_MS)
  } catch {
    dispose()
    callbacks.onStatus('error')
  }

  return dispose
}
