import type { Map as LibreMap } from 'maplibre-gl'
import { MAP_LOAD_TIMEOUT_MS } from '../mapConfig'
import { CHARACTER_CONFIG, CHARACTER_LAYER_ID, type CharacterCallbacks, type CharacterConfig } from './characterConfig'
import { createCharacterState } from './characterMotion'
import { createMovementSession } from './movementSession'
import type { CharacterLayer } from './characterLayer'
import { createFollowCamera } from './followCamera'
import { attachMinimap } from '../hud/minimap'

export function attachCharacter(map: LibreMap, callbacks: CharacterCallbacks, maxPitch: number, config: CharacterConfig = CHARACTER_CONFIG) {
  let disposed = false
  let loaded = false
  let ready = false
  let generation = 0
  let timeout: ReturnType<typeof setTimeout> | undefined
  const state = createCharacterState(config)
  let layer: CharacterLayer | undefined
  let groundReady = false
  let controlled = false
  let minimapEnabled = true
  let disposeMinimap: (() => void) | undefined
  const camera = createFollowCamera(map, state, maxPitch, (mode) => callbacks.onCameraMode?.(mode))
  function updateMinimap() {
    disposeMinimap?.()
    disposeMinimap = controlled && minimapEnabled ? attachMinimap(map, (roads) => callbacks.onMinimapRoads?.(roads)) : undefined
  }
  const movement = createMovementSession(map, state, () => { layer?.updateCharacter(); camera.track() },
    (next) => callbacks.onCharacterState?.(next), () => ready && groundReady,
    (enabled) => {
      controlled = enabled
      if (enabled) camera.setMode('follow')
      else camera.reset()
      updateMinimap()
      callbacks.onCharacterControl?.(enabled)
    })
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
      camera.setMode('free')
      map.easeTo({ center: [state.longitude, state.latitude], zoom: config.inspectionZoom,
        pitch: Math.min(55, maxPitch), bearing: config.inspectionBearing, duration: 650, padding: camera.basePadding() })
      return true
    },
    retry() { void start() },
    setControl(enabled) {
      if (disposed || !ready) return false
      map.stop()
      movement.setEnabled(enabled)
      return true
    },
    setCamera(mode) { if (!disposed && controlled) camera.setMode(mode) },
    setMinimap(enabled) { minimapEnabled = enabled; updateMinimap() },
  })
  return () => {
    if (disposed) return
    disposed = true
    generation++
    clearTimeout(timeout)
    map.off('load', onLoad)
    removeLayer()
    movement.dispose()
    disposeMinimap?.()
    camera.dispose()
    callbacks.onCharacterController?.(null)
  }
}
