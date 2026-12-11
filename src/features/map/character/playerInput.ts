import type { MovementInput } from './characterMotion'

const keys: Record<string, keyof MovementInput> = {
  KeyW: 'forward', ArrowUp: 'forward', KeyS: 'forward', ArrowDown: 'forward',
  KeyD: 'right', ArrowRight: 'right', KeyA: 'right', ArrowLeft: 'right',
}
const negative = new Set(['KeyS', 'ArrowDown', 'KeyA', 'ArrowLeft'])

// Só o canvas em foco recebe comandos; controles HTML conservam seu teclado.
export function attachPlayerInput(canvas: HTMLCanvasElement, onInput: (input: MovementInput) => void, onExit: () => void) {
  const held = new Set<string>()
  function publish() {
    const input: MovementInput = { forward: 0, right: 0 }
    for (const key of held) input[keys[key]] += negative.has(key) ? -1 : 1
    input.forward = Math.sign(input.forward)
    input.right = Math.sign(input.right)
    onInput(input)
  }
  function clear() { held.clear(); publish() }
  function down(event: KeyboardEvent) {
    if (event.code === 'Escape') { clear(); onExit(); return }
    if (!keys[event.code] || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.isComposing) return
    event.preventDefault()
    if (event.repeat) return
    if (!held.has(event.code)) { held.add(event.code); publish() }
  }
  function up(event: KeyboardEvent) { if (held.delete(event.code)) { event.preventDefault(); publish() } }
  function visibility() { if (document.hidden) clear() }
  canvas.addEventListener('keydown', down)
  canvas.addEventListener('blur', clear)
  window.addEventListener('keyup', up)
  window.addEventListener('blur', clear)
  document.addEventListener('visibilitychange', visibility)
  return () => {
    canvas.removeEventListener('keydown', down)
    canvas.removeEventListener('blur', clear)
    window.removeEventListener('keyup', up)
    window.removeEventListener('blur', clear)
    document.removeEventListener('visibilitychange', visibility)
    clear()
  }
}
