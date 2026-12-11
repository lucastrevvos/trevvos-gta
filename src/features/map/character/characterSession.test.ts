import type { CustomLayerInterface, Map as LibreMap } from 'maplibre-gl'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { attachCharacter } from './characterSession'
import { CHARACTER_CONFIG, type CharacterCallbacks, type CharacterControls } from './characterConfig'
import { MAP_LOAD_TIMEOUT_MS } from '../mapConfig'

const factory = vi.hoisted(() => ({ create: vi.fn() }))
vi.mock('./characterLayer', () => ({ createCharacterLayer: factory.create }))

beforeEach(() => { vi.useFakeTimers(); factory.create.mockReset() })
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers() })

function setup() {
  const listeners = new Set<() => void>()
  let layer: CustomLayerInterface | undefined
  let callbacks: CharacterCallbacks = {}
  let controller: CharacterControls | null = null
  const removed = vi.fn()
  factory.create.mockImplementation((_config, next: CharacterCallbacks) => {
    callbacks = next
    return { id: 'trevvos-static-character', type: 'custom', render: vi.fn(), updateCharacter: vi.fn(), onRemove: removed }
  })
  const map = {
    on: (_event: string, callback: () => void) => { listeners.add(callback) },
    off: (_event: string, callback: () => void) => { listeners.delete(callback) },
    addLayer: vi.fn((next: CustomLayerInterface) => { layer = next }),
    getLayer: () => layer,
    removeLayer: vi.fn(() => { layer?.onRemove?.(map as unknown as LibreMap, {} as WebGL2RenderingContext); layer = undefined }),
    easeTo: vi.fn(),
    stop: vi.fn(), jumpTo: vi.fn(),
    keyboard: { isEnabled: () => true, disable: vi.fn(), enable: vi.fn() },
    getCanvas: () => document.createElement('canvas'),
    getPadding: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
    setPadding: vi.fn(),
  }
  const status = vi.fn()
  const dispose = attachCharacter(map as unknown as LibreMap, {
    onCharacterStatus: status, onCharacterController: (next) => { controller = next },
  }, 50)
  return { map, status, dispose, listeners, removed,
    load: () => listeners.forEach((callback) => callback()),
    current: () => callbacks,
    controls: () => { if (!controller) throw new Error('Controller ausente'); return controller },
  }
}

test('inspeção usa posição conhecida e limite da câmera; retry mantém a instância do mapa', async () => {
  const f = setup()
  expect(f.controls().focus()).toBe(false)
  f.load()
  await vi.waitFor(() => expect(f.map.addLayer).toHaveBeenCalledTimes(1))
  f.current().onCharacterStatus?.('ready')
  expect(f.controls().focus()).toBe(true)
  expect(f.map.easeTo).toHaveBeenCalledWith(expect.objectContaining({
    center: [CHARACTER_CONFIG.longitude, CHARACTER_CONFIG.latitude], zoom: 21.5, pitch: 50,
  }))
  f.controls().retry()
  await vi.waitFor(() => expect(f.map.addLayer).toHaveBeenCalledTimes(2))
  expect(f.removed).toHaveBeenCalledTimes(1)
  f.dispose()
  f.dispose()
  expect(f.removed).toHaveBeenCalledTimes(2)
  expect(f.listeners.size).toBe(0)
  expect(vi.getTimerCount()).toBe(0)
})

test('ativação aguarda modelo e retry/desmontagem devolvem teclado ao mapa', async () => {
  const f = setup()
  expect(f.controls().setControl(true)).toBe(false)
  f.load()
  await vi.waitFor(() => expect(f.map.addLayer).toHaveBeenCalledTimes(1))
  f.current().onCharacterStatus?.('ready')
  expect(f.controls().setControl(true)).toBe(true)
  expect(f.map.keyboard.disable).toHaveBeenCalledOnce()
  f.controls().retry()
  expect(f.map.keyboard.enable).toHaveBeenCalledOnce()
  await vi.waitFor(() => expect(f.map.addLayer).toHaveBeenCalledTimes(2))
  f.current().onCharacterStatus?.('ready')
  f.controls().setControl(true)
  f.dispose()
  expect(f.map.keyboard.enable).toHaveBeenCalledTimes(2)
  expect(vi.getTimerCount()).toBe(0)
})

test('timeout remove a camada, cancela a geração antiga e ignora conclusão tardia', async () => {
  const f = setup()
  f.load()
  await vi.waitFor(() => expect(f.map.addLayer).toHaveBeenCalledTimes(1))
  const stale = f.current()
  vi.advanceTimersByTime(MAP_LOAD_TIMEOUT_MS)
  expect(f.status).toHaveBeenLastCalledWith('error')
  expect(f.removed).toHaveBeenCalledTimes(1)
  stale.onCharacterStatus?.('ready')
  expect(f.status).toHaveBeenLastCalledWith('error')
  f.controls().retry()
  await vi.waitFor(() => expect(f.map.addLayer).toHaveBeenCalledTimes(2))
  f.current().onCharacterStatus?.('ready')
  expect(f.status).toHaveBeenLastCalledWith('ready')
  f.dispose()
})

test('desmontagem antes do import/montagem não adiciona camada nem reativa callbacks', async () => {
  const f = setup()
  f.load()
  f.dispose()
  await Promise.resolve()
  await Promise.resolve()
  expect(f.map.addLayer).not.toHaveBeenCalled()
  expect(f.listeners.size).toBe(0)
  expect(vi.getTimerCount()).toBe(0)
})

test('falha durante controle libera teclado e permite retry sem camada/câmera antigas', async () => {
  const f = setup()
  f.load()
  await vi.waitFor(() => expect(f.map.addLayer).toHaveBeenCalledOnce())
  f.current().onCharacterStatus?.('ready')
  f.controls().setControl(true)
  f.current().onCharacterStatus?.('error')
  await Promise.resolve()
  expect(f.map.keyboard.enable).toHaveBeenCalledOnce()
  expect(f.controls().setControl(true)).toBe(false)
  f.controls().retry()
  await vi.waitFor(() => expect(f.map.addLayer).toHaveBeenCalledTimes(2))
  f.current().onCharacterStatus?.('ready')
  expect(f.controls().setControl(true)).toBe(true)
  f.dispose()
  expect(f.map.keyboard.enable).toHaveBeenCalledTimes(2)
  expect(vi.getTimerCount()).toBe(0)
})

test('retry imediato não permite que remoção assíncrona antiga remova a nova geração', async () => {
  const f = setup()
  f.load()
  await vi.waitFor(() => expect(f.map.addLayer).toHaveBeenCalledTimes(1))
  f.current().onCharacterStatus?.('error')
  f.controls().retry()
  await vi.waitFor(() => expect(f.map.addLayer).toHaveBeenCalledTimes(2))
  f.current().onCharacterStatus?.('ready')
  expect(f.removed).toHaveBeenCalledTimes(1)
  expect(f.controls().focus()).toBe(true)
  f.dispose()
})
