import type { PlayerInput } from './player'
export interface Orbit {
  yaw: number
  pitch: number
  distance: number
}
export function attachLabInput(
  canvas: HTMLCanvasElement,
  orbit: Orbit,
  pause: () => void,
  interact: () => void = () => {}
) {
  const held = new Set<string>()
  let dragging = false,
    active = true
  const movement = new Set([
    'KeyW',
    'KeyA',
    'KeyS',
    'KeyD',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'ShiftLeft',
    'ShiftRight'
  ])
  function clear() {
    held.clear()
    dragging = false
    pause()
  }
  function down(event: KeyboardEvent) {
    if (
      event.code === 'KeyE' &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.metaKey &&
      !event.isComposing
    ) {
      event.preventDefault()
      if (!event.repeat) interact()
      return
    }
    if (event.code === 'Escape') {
      clear()
      return
    }
    if (
      !movement.has(event.code) ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey ||
      event.isComposing
    )
      return
    event.preventDefault()
    if (!event.repeat) held.add(event.code)
  }
  function up(event: KeyboardEvent) {
    held.delete(event.code)
  }
  function pointerDown(event: PointerEvent) {
    if (event.button !== 0 && event.button !== 2) return
    canvas.focus({ preventScroll: true })
    dragging = true
    canvas.setPointerCapture(event.pointerId)
  }
  function pointerMove(event: PointerEvent) {
    if (!dragging) return
    orbit.yaw -= event.movementX * 0.005
    orbit.pitch = Math.max(
      0.12,
      Math.min(1.15, orbit.pitch + event.movementY * 0.004)
    )
  }
  function pointerUp() {
    dragging = false
  }
  function context(event: Event) {
    event.preventDefault()
  }
  function wheel(event: WheelEvent) {
    event.preventDefault()
    orbit.distance = Math.max(
      2.5,
      Math.min(12, orbit.distance + event.deltaY * 0.006)
    )
  }
  function visibility() {
    if (document.hidden) clear()
  }
  canvas.addEventListener('keydown', down)
  window.addEventListener('keyup', up)
  canvas.addEventListener('blur', clear)
  window.addEventListener('blur', clear)
  document.addEventListener('visibilitychange', visibility)
  canvas.addEventListener('pointerdown', pointerDown)
  canvas.addEventListener('pointermove', pointerMove)
  canvas.addEventListener('pointerup', pointerUp)
  canvas.addEventListener('lostpointercapture', pointerUp)
  canvas.addEventListener('contextmenu', context)
  canvas.addEventListener('wheel', wheel, { passive: false })
  return {
    orbiting: () => dragging,
    read(): PlayerInput {
      const pressed = (...codes: string[]) =>
        codes.some((code) => held.has(code))
      return {
        forward:
          Number(pressed('KeyW', 'ArrowUp')) -
          Number(pressed('KeyS', 'ArrowDown')),
        right:
          Number(pressed('KeyD', 'ArrowRight')) -
          Number(pressed('KeyA', 'ArrowLeft')),
        run: pressed('ShiftLeft', 'ShiftRight')
      }
    },
    dispose() {
      if (!active) return
      active = false
      clear()
      canvas.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      canvas.removeEventListener('blur', clear)
      window.removeEventListener('blur', clear)
      document.removeEventListener('visibilitychange', visibility)
      canvas.removeEventListener('pointerdown', pointerDown)
      canvas.removeEventListener('pointermove', pointerMove)
      canvas.removeEventListener('pointerup', pointerUp)
      canvas.removeEventListener('lostpointercapture', pointerUp)
      canvas.removeEventListener('contextmenu', context)
      canvas.removeEventListener('wheel', wheel)
    }
  }
}
