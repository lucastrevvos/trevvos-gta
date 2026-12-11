import type { Map as LibreMap } from 'maplibre-gl'
import { afterEach, expect, test, vi } from 'vitest'
import { CHARACTER_CONFIG } from './characterConfig'
import { createCharacterState } from './characterMotion'
import { createMovementSession } from './movementSession'

afterEach(() => { vi.unstubAllGlobals(); document.body.replaceChildren() })

function fixture(keyboardEnabled = true) {
  let id = 0
  const frames = new Map<number, FrameRequestCallback>()
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frames.set(++id, callback); return id })
  vi.stubGlobal('cancelAnimationFrame', (key: number) => frames.delete(key))
  const canvas = document.createElement('canvas')
  canvas.tabIndex = 0
  document.body.append(canvas)
  const map = { keyboard: { isEnabled: () => keyboardEnabled, disable: vi.fn(), enable: vi.fn() },
    getCanvas: () => canvas, getBearing: () => 90, project: vi.fn(() => ({ x: 1, y: 1 })), jumpTo: vi.fn() }
  const state = createCharacterState(CHARACTER_CONFIG)
  const update = vi.fn()
  const publish = vi.fn()
  const control = vi.fn()
  let terrainReady = true
  const session = createMovementSession(map as unknown as LibreMap, state, update, publish, () => terrainReady, control)
  function key(code: string, type = 'keydown', options = {}) { canvas.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true, ...options })) }
  function frame(time: number) { const batch = [...frames.values()]; frames.clear(); batch.forEach((callback) => callback(time)) }
  return { session, canvas, map, frames, state, update, publish, control, key, frame, setTerrain: (ready: boolean) => { terrainReady = ready } }
}

test('modo explícito separa teclado do mapa, para em idle e remove listeners/RAF', () => {
  const f = fixture()
  f.key('KeyW')
  expect(f.frames.size).toBe(0)
  f.session.setEnabled(true)
  expect(f.map.keyboard.disable).toHaveBeenCalledOnce()
  f.key('KeyW')
  f.key('KeyW') // autorepeat não duplica o loop
  expect(f.frames.size).toBe(1)
  f.frame(100)
  f.frame(116)
  expect(f.state.animation).toBe('walk')
  expect(f.state.headingDegrees).toBe(90)
  expect(f.map.jumpTo).toHaveBeenCalledWith({ center: [f.state.longitude, f.state.latitude] })
  f.key('KeyW', 'keyup')
  expect(f.state.animation).toBe('idle')
  expect(f.frames.size).toBe(0)
  const count = f.update.mock.calls.length
  f.frame(1000)
  expect(f.update).toHaveBeenCalledTimes(count)
  f.session.dispose()
  f.session.dispose()
  expect(f.map.keyboard.enable).toHaveBeenCalledOnce()
  f.key('KeyW')
  expect(f.frames.size).toBe(0)
})

test('blur, foco em UI e aba oculta interrompem teclas; retorno não retoma movimento', () => {
  const f = fixture()
  f.session.setEnabled(true)
  for (const pause of [() => window.dispatchEvent(new Event('blur')), () => f.canvas.dispatchEvent(new Event('blur')),
    () => { vi.spyOn(document, 'hidden', 'get').mockReturnValue(true); document.dispatchEvent(new Event('visibilitychange')) }]) {
    f.key('ArrowUp'); f.frame(100); f.frame(116)
    pause()
    expect(f.frames.size).toBe(0)
    expect(f.state.animation).toBe('idle')
    window.dispatchEvent(new Event('focus'))
    f.key('KeyW', 'keydown', { repeat: true })
    expect(f.frames.size).toBe(0)
  }
  f.session.dispose()
  vi.restoreAllMocks()
})

test('modificadores/UI não movimentam; Esc restaura estado anterior do teclado', () => {
  const f = fixture(false)
  f.session.setEnabled(true)
  f.key('KeyW', 'keydown', { ctrlKey: true })
  f.key('ArrowUp', 'keydown', { shiftKey: true })
  const input = document.createElement('input')
  document.body.append(input)
  input.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true }))
  expect(f.frames.size).toBe(0)
  f.key('Escape')
  expect(f.control).toHaveBeenLastCalledWith(false)
  expect(f.map.keyboard.enable).not.toHaveBeenCalled()
  f.session.dispose()
})

test('limita suspensão longa, espera DEM e encerra loop na borda', () => {
  const f = fixture()
  f.session.setEnabled(true)
  f.setTerrain(false)
  f.key('KeyW'); f.frame(100); f.frame(1000)
  expect(f.state.distanceMeters).toBe(0)
  f.setTerrain(true)
  f.frame(1_000_000)
  expect(f.state.distanceMeters).toBeCloseTo(0.075)
  f.state.longitude = -48.54945
  f.frame(1_000_016)
  expect(f.state.atBoundary).toBe(true)
  expect(f.frames.size).toBe(0)
  f.session.dispose()
})

test('câmera preserva visão enquanto está na zona central e recentra ao sair', () => {
  const f = fixture()
  Object.defineProperties(f.canvas, { clientWidth: { value: 600 }, clientHeight: { value: 800 } })
  f.map.project.mockReturnValue({ x: 300, y: 400 })
  f.session.setEnabled(true)
  f.key('KeyW'); f.frame(100); f.frame(116)
  expect(f.map.jumpTo).not.toHaveBeenCalled()
  f.map.project.mockReturnValue({ x: 300, y: 300 })
  f.frame(132)
  expect(f.map.jumpTo).toHaveBeenCalledExactlyOnceWith({ center: [f.state.longitude, f.state.latitude] })
  f.session.dispose()
})

test('aliases não aceleram e teclas opostas param até soltar uma direção', () => {
  const f = fixture()
  f.session.setEnabled(true)
  f.key('KeyW'); f.key('ArrowUp'); f.frame(100); f.frame(116)
  expect(f.state.distanceMeters).toBeCloseTo(1.5 * 0.016)
  f.key('ArrowUp', 'keyup')
  f.key('KeyS')
  expect(f.state.animation).toBe('idle')
  expect(f.frames.size).toBe(0)
  f.key('KeyS', 'keyup')
  expect(f.frames.size).toBe(1)
  f.frame(200); f.frame(216)
  expect(f.state.animation).toBe('walk')
  f.session.dispose()
})
