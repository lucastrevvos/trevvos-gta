import type { Map as LibreMap } from 'maplibre-gl'
import { MAP_LOAD_TIMEOUT_MS } from '../mapConfig'
import { CHARACTER_CONFIG, CHARACTER_LAYER_ID, type CharacterCallbacks, type CharacterConfig } from './characterConfig'
import { createCharacterState } from './characterMotion'
import { createMovementSession } from './movementSession'
import type { CharacterLayer } from './characterLayer'

export function attachCharacter(map: LibreMap, callbacks: CharacterCallbacks, maxPitch: number, config: CharacterConfig = CHARACTER_CONFIG) {
  let disposed = false
  let loaded = false
  let ready = false
  let generation = 0
  let timeout: ReturnType<typeof setTimeout> | undefined
  const state = createCharacterState(config)
  let layer: CharacterLayer | undefined
  let groundReady = false
  const movement = createMovementSession(map, state, () => layer?.updateCharacter(),
    (next) => callbacks.onCharacterState?.(next), () => ready && groundReady,
    (enabled) => callbacks.onCharacterControl?.(enabled))
  callbacks.onCharacterState?.({ ...state })

  function removeLayer() {
    movement.setEnabled(false)
    if (map.getLayer(CHARACTER_LAYER_ID)) map.removeLayer(CHARACTER_LAYER_ID)
    layer = undefined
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
      layer = createCharacterLayer(config, {
        onCharacterStatus(status) {
          if (disposed || ticket !== generation) return
          if (status === 'error') { fail(); return }
          ready = status === 'ready'
          if (ready) clearTimeout(timeout)
          callbacks.onCharacterStatus?.(status)
        },
        onCharacterGround(ground) {
          if (!disposed && ticket === generation) {
            groundReady = ground.kind !== 'pending'
            callbacks.onCharacterGround?.(ground)
          }
        },
      }, undefined, state)
      map.addLayer(layer)
    } catch { fail() }
  }
  const onLoad = () => { loaded = true; void start() }
  map.on('load', onLoad)
  callbacks.onCharacterController?.({
    focus() {
      if (disposed || !loaded || !ready) return false
      map.easeTo({ center: [state.longitude, state.latitude], zoom: config.inspectionZoom,
        pitch: Math.min(55, maxPitch), bearing: config.inspectionBearing, duration: 650 })
      return true
    },
    retry() { void start() },
    setControl(enabled) {
      if (disposed || !ready) return false
      map.stop()
      if (enabled) map.jumpTo({ center: [state.longitude, state.latitude], zoom: config.inspectionZoom,
        pitch: Math.min(55, maxPitch) })
      movement.setEnabled(enabled)
      return true
    },
  })
  return () => {
    if (disposed) return
    disposed = true
    generation++
    clearTimeout(timeout)
    map.off('load', onLoad)
    removeLayer()
    movement.dispose()
    callbacks.onCharacterController?.(null)
  }
}
