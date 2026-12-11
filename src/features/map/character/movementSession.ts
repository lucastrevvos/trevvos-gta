import type { Map as LibreMap } from 'maplibre-gl'
import { advanceCharacter, MOVEMENT_CONFIG, type CharacterState, type MovementInput, type MovementConfig } from './characterMotion'
import { attachPlayerInput } from './playerInput'

export function createMovementSession(map: LibreMap, state: CharacterState,
  update: () => void, publish: (state: CharacterState) => void, canMove: () => boolean,
  onControl: (enabled: boolean) => void, config: MovementConfig = MOVEMENT_CONFIG) {
  let cleanupInput: (() => void) | undefined
  let restoreKeyboard = false
  let frame: number | undefined
  let previous = 0
  let lastPublish = 0
  let input: MovementInput = { forward: 0, right: 0 }
  let disposed = false

  function stop() {
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = undefined
    previous = 0
    input = { forward: 0, right: 0 }
    if (state.animation !== 'idle') { state.animation = 'idle'; update() }
    publish({ ...state })
  }
  function tick(now: number) {
    frame = undefined
    if (!cleanupInput || disposed) return
    const delta = previous ? (now - previous) / 1000 : 0
    previous = now
    if (canMove()) {
      const moved = advanceCharacter(state, input, map.getBearing(), delta, config)
      update()
      if (moved) {
        // Zona central evita eventos de câmera a cada quadro. Sem órbita/HUD da #6.
        const point = map.project([state.longitude, state.latitude])
        const canvas = map.getCanvas()
        if (point.x < canvas.clientWidth * 0.3 || point.x > canvas.clientWidth * 0.7 ||
          point.y < canvas.clientHeight * 0.4 || point.y > canvas.clientHeight * 0.65) {
          map.jumpTo({ center: [state.longitude, state.latitude] })
        }
      }
      if (state.atBoundary) { stop(); return }
    } else if (state.animation !== 'idle') { state.animation = 'idle'; update() }
    if (now - lastPublish >= 100) { publish({ ...state }); lastPublish = now }
    if (input.forward || input.right) frame = requestAnimationFrame(tick)
  }
  function setEnabled(enabled: boolean) {
    if (disposed || enabled === Boolean(cleanupInput)) return
    if (enabled) {
      restoreKeyboard = map.keyboard.isEnabled()
      map.keyboard.disable()
      cleanupInput = attachPlayerInput(map.getCanvas(), (next) => {
        input = next
        if (!input.forward && !input.right) { stop(); return }
        if (frame === undefined) { previous = 0; frame = requestAnimationFrame(tick) }
      }, () => setEnabled(false))
      map.getCanvas().focus({ preventScroll: true })
    } else {
      const cleanup = cleanupInput
      cleanupInput = undefined
      cleanup?.()
      stop()
      if (restoreKeyboard) map.keyboard.enable()
    }
    onControl(enabled)
  }
  return { setEnabled, dispose() { setEnabled(false); disposed = true; stop() } }
}
