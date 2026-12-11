import type { Map as LibreMap } from 'maplibre-gl'
import { MAP_LOAD_TIMEOUT_MS } from '../mapConfig'
import { CHARACTER_CONFIG, CHARACTER_LAYER_ID, type CharacterCallbacks, type CharacterConfig } from './characterConfig'

export function attachCharacter(map: LibreMap, callbacks: CharacterCallbacks, maxPitch: number, config: CharacterConfig = CHARACTER_CONFIG) {
  let disposed = false
  let loaded = false
  let ready = false
  let generation = 0
  let timeout: ReturnType<typeof setTimeout> | undefined

  function removeLayer() {
    if (map.getLayer(CHARACTER_LAYER_ID)) map.removeLayer(CHARACTER_LAYER_ID)
  }
  async function start() {
    if (disposed || !loaded) return
    const ticket = ++generation
    ready = false
    clearTimeout(timeout)
    removeLayer()
    callbacks.onCharacterStatus?.('loading')
    function fail() {
      if (disposed || ticket !== generation) return
      ready = false
      clearTimeout(timeout)
      callbacks.onCharacterStatus?.('error')
      queueMicrotask(() => { if (!disposed && ticket === generation) removeLayer() })
    }
    timeout = setTimeout(() => {
      if (disposed || ticket !== generation) return
      fail()
      generation++
      removeLayer()
    }, MAP_LOAD_TIMEOUT_MS)
    try {
      const { createCharacterLayer } = await import('./characterLayer')
      if (disposed || ticket !== generation) return
      const layer = createCharacterLayer(config, {
        onCharacterStatus(status) {
          if (disposed || ticket !== generation) return
          if (status === 'error') { fail(); return }
          ready = status === 'ready'
          if (ready) clearTimeout(timeout)
          callbacks.onCharacterStatus?.(status)
        },
        onCharacterGround(ground) {
          if (!disposed && ticket === generation) callbacks.onCharacterGround?.(ground)
        },
      })
      map.addLayer(layer)
    } catch { fail() }
  }
  const onLoad = () => { loaded = true; void start() }
  map.on('load', onLoad)
  callbacks.onCharacterController?.({
    focus() {
      if (disposed || !loaded || !ready) return false
      map.easeTo({ center: [config.longitude, config.latitude], zoom: config.inspectionZoom,
        pitch: Math.min(55, maxPitch), bearing: config.inspectionBearing, duration: 650 })
      return true
    },
    retry() { void start() },
  })
  return () => {
    if (disposed) return
    disposed = true
    generation++
    clearTimeout(timeout)
    map.off('load', onLoad)
    removeLayer()
    callbacks.onCharacterController?.(null)
  }
}
