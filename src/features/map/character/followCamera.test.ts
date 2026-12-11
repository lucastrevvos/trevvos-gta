import type { Map as LibreMap } from 'maplibre-gl'
import { afterEach, expect, test, vi } from 'vitest'
import { CHARACTER_CONFIG } from './characterConfig'
import { createCharacterState, offsetMeters } from './characterMotion'
import { cameraStep, createFollowCamera, FOLLOW_CAMERA, type CameraPose } from './followCamera'

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })
const target: CameraPose = { longitude: CHARACTER_CONFIG.longitude, latitude: CHARACTER_CONFIG.latitude,
  zoom: FOLLOW_CAMERA.zoom, pitch: 50, top: 192 }

test('amortecimento converge sem overshoot e independe da frequência de quadros', () => {
  const start = { ...target, longitude: target.longitude + 0.001, zoom: 13, pitch: 0, top: 0 }
  function simulate(rate: number) {
    let pose = start
    for (let step = 0; step < rate; step++) {
      const result = cameraStep(pose, target, 1 / rate)
      expect(result.pose.longitude).toBeLessThanOrEqual(pose.longitude)
      expect(result.pose.longitude).toBeGreaterThanOrEqual(target.longitude)
      pose = result.pose
    }
    return pose
  }
  const a = simulate(30)
  const b = simulate(120)
  expect(a.longitude).toBeCloseTo(b.longitude, 10)
  expect(a.zoom).toBeCloseTo(b.zoom, 8)
  expect(a.top).toBeCloseTo(b.top, 8)
  expect(Math.abs(a.longitude - target.longitude)).toBeLessThan(0.000005)
  expect(cameraStep(start, target, 600).pose).toEqual(cameraStep(start, target, 0.05).pose)
  expect(cameraStep(target, target, 0.016).settled).toBe(true)
})

function fixture() {
  let id = 0
  const frames = new Map<number, FrameRequestCallback>()
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frames.set(++id, callback); return id })
  vi.stubGlobal('cancelAnimationFrame', (key: number) => frames.delete(key))
  const state = createCharacterState(CHARACTER_CONFIG)
  const listeners = new Map<string, Set<(event?: object) => void>>()
  let pose = { ...target, longitude: target.longitude + 0.0002, zoom: 17, pitch: 0, top: 0 }
  const map = {
    getCenter: () => ({ lng: pose.longitude, lat: pose.latitude }), getZoom: () => pose.zoom, getPitch: () => pose.pitch,
    getPadding: () => ({ top: pose.top, bottom: 0, left: 0, right: 0 }),
    getCanvas: () => ({ clientHeight: 800 }), stop: vi.fn(), easeTo: vi.fn(), setPadding: vi.fn(),
    on(event: string, callback: (event?: object) => void) { if (!listeners.has(event)) listeners.set(event, new Set()); listeners.get(event)?.add(callback) },
    off(event: string, callback: (event?: object) => void) { listeners.get(event)?.delete(callback) },
    jumpTo: vi.fn((next: { center: [number, number]; zoom: number; pitch: number; padding: { top: number } }) => {
      pose = { longitude: next.center[0], latitude: next.center[1], zoom: next.zoom, pitch: next.pitch, top: next.padding.top }
    }),
  }
  const onMode = vi.fn()
  const camera = createFollowCamera(map as unknown as LibreMap, state, 50, onMode)
  let now = 0
  function frame(delta = 1000 / 60) { now += delta; const batch = [...frames.values()]; frames.clear(); batch.forEach((callback) => callback(now)) }
  function settle() { for (let step = 0; step < 300 && frames.size; step++) frame(); expect(frames.size).toBe(0) }
  return { map, state, frames, frame, settle, camera, onMode, listeners, pose: () => pose }
}

test('enquadra a 62% da altura, limita pitch e encerra RAF ao estabilizar; walking não salta', () => {
  const f = fixture()
  f.camera.setMode('follow')
  f.settle()
  expect(f.pose()).toMatchObject({ zoom: FOLLOW_CAMERA.zoom, pitch: 50, top: 192 })
  expect(f.pose().longitude).toBeCloseTo(f.state.longitude, 9)
  expect(f.map.jumpTo.mock.lastCall?.[0]).not.toHaveProperty('bearing')
  for (let step = 0; step < 120; step++) {
    const next = offsetMeters(f.state.longitude, f.state.latitude, 0.025, 0)
    f.state.longitude = next.lng
    const before = f.pose().longitude
    f.camera.track(); f.frame()
    expect(f.pose().longitude - before).toBeLessThan(0.0000003)
  }
  f.settle()
  f.camera.dispose()
  f.camera.dispose()
  expect([...f.listeners.values()].every((set) => set.size === 0)).toBe(true)
  expect(f.map.setPadding).toHaveBeenCalledOnce()
  f.camera.track(); f.frame()
  expect(f.frames.size).toBe(0)
})

test('visão livre e interação nativa liberam a câmera; retomar/resize são suaves', () => {
  const f = fixture()
  f.camera.setMode('follow'); f.settle()
  f.camera.setMode('free')
  const count = f.map.jumpTo.mock.calls.length
  f.state.longitude += 0.0001
  f.camera.track(); f.frame()
  expect(f.map.jumpTo).toHaveBeenCalledTimes(count)
  f.camera.setMode('follow'); f.frame()
  expect(f.pose().longitude).not.toBe(f.state.longitude)
  f.listeners.get('dragstart')?.forEach((callback) => callback({ originalEvent: new Event('mousedown') }))
  expect(f.onMode).toHaveBeenLastCalledWith('free')
  expect(f.frames.size).toBe(0)
  f.camera.setMode('follow'); f.settle()
  f.listeners.get('resize')?.forEach((callback) => callback())
  expect(f.frames.size).toBe(1)
  f.camera.reset()
  expect(f.map.easeTo).toHaveBeenCalledWith({ padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 250 })
  f.camera.dispose()
})

test('blur/aba oculta cancelam; callbacks de movimento não reativam câmera sem foco', () => {
  const f = fixture()
  f.camera.setMode('follow'); f.frame()
  window.dispatchEvent(new Event('blur'))
  f.camera.track()
  expect(f.frames.size).toBe(0)
  window.dispatchEvent(new Event('focus'))
  expect(f.frames.size).toBe(1)
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  document.dispatchEvent(new Event('visibilitychange'))
  f.camera.track()
  expect(f.frames.size).toBe(0)
  f.camera.dispose()
  window.dispatchEvent(new Event('focus'))
  expect(f.frames.size).toBe(0)
})
