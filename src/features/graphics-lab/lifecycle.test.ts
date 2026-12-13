import {
  BoxGeometry,
  Mesh,
  MeshStandardMaterial,
  type WebGLRenderer
} from 'three'
import { afterEach, expect, test, vi } from 'vitest'
import { createLabData, parseGeography, parseElevation } from './geography'
import { mountGraphicsLab, type LabController } from './session'
import { createGameLoop } from './gameLoop'
import { attachLabInput } from './input'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.replaceChildren()
})
function framesFixture() {
  let id = 0
  const frames = new Map<number, FrameRequestCallback>()
  vi.stubGlobal(
    'requestAnimationFrame',
    (callback: FrameRequestCallback) => {
      frames.set(++id, callback)
      return id
    }
  )
  vi.stubGlobal('cancelAnimationFrame', (key: number) => frames.delete(key))
  return {
    frames,
    tick(now: number) {
      const batch = [...frames.values()]
      frames.clear()
      batch.forEach((fn) => fn(now))
    }
  }
}
const data = () =>
  createLabData(
    parseGeography({
      schema: 1,
      origin: [0, 0],
      bbox: [-0.001, -0.001, 0.001, 0.001],
      capturedAt: 'fixture',
      source: 'fixture',
      license: 'ODbL-1.0',
      features: []
    }),
    parseElevation({
      size: 2,
      bbox: [-0.001, -0.001, 0.001, 0.001],
      values: [0, 0, 0, 0],
      originAltitude: 0,
      source: 'fixture'
    })
  )
function fixture() {
  const raf = framesFixture()
  const disconnect = vi.fn()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = vi.fn()
      disconnect = disconnect
    }
  )
  const container = document.createElement('div')
  document.body.append(container)
  const canvas = document.createElement('canvas')
  const renderer = {
    domElement: canvas,
    getContext: () => ({
      getExtension: () => null,
      getParameter: () => 'test GPU',
      RENDERER: 1
    }),
    shadowMap: { enabled: false, type: 0 },
    info: {
      autoReset: false,
      reset: vi.fn(),
      render: { calls: 1, triangles: 12 },
      memory: { geometries: 1, textures: 0 }
    },
    setPixelRatio: vi.fn(),
    setSize: vi.fn(),
    render: vi.fn(),
    dispose: vi.fn(),
    forceContextLoss: vi.fn()
  }
  const model = new Mesh(
    new BoxGeometry(1, 1.75, 1),
    new MeshStandardMaterial()
  )
  const status = vi.fn(),
    snapshot = vi.fn()
  let control: LabController | null = null,
    signal: AbortSignal | undefined
  function mount(
    avatar: (s: AbortSignal) => Promise<Mesh> = async () => model
  ) {
    return mountGraphicsLab(
      container,
      {
        status,
        snapshot,
        data: vi.fn(),
        controller: (next) => {
          control = next
        }
      },
      {
        data: async (s) => {
          signal = s
          return data()
        },
        avatar,
        renderer: () => renderer as unknown as WebGLRenderer
      }
    )
  }
  return {
    ...raf,
    container,
    canvas,
    renderer,
    model,
    status,
    snapshot,
    mount,
    disconnect,
    signal: () => signal,
    controller: () => control
  }
}
test('montagem/render/resize/perfis e descarte liberam canvas, contexto próprio, RAF, listeners e geometrias', async () => {
  const f = fixture(),
    release = vi.spyOn(f.model.geometry, 'dispose'),
    dispose = f.mount()
  await vi.waitFor(() => expect(f.status).toHaveBeenLastCalledWith('ready'))
  expect(f.container.querySelectorAll('canvas')).toHaveLength(1)
  f.tick(100)
  f.tick(400)
  expect(f.snapshot).toHaveBeenCalled()
  f.controller()?.profile('low')
  expect(f.renderer.shadowMap.enabled).toBe(false)
  dispose()
  dispose()
  expect(f.signal()?.aborted).toBe(true)
  expect(release).toHaveBeenCalledOnce()
  expect(f.renderer.dispose).toHaveBeenCalledOnce()
  expect(f.renderer.forceContextLoss).toHaveBeenCalledOnce()
  expect(f.frames.size).toBe(0)
  expect(f.container.children).toHaveLength(0)
  expect(f.disconnect).toHaveBeenCalledOnce()
  window.dispatchEvent(new Event('focus'))
  expect(f.frames.size).toBe(0)
})
test('resposta tardia do GLB é descartada após desmontagem, sem reativar ready', async () => {
  const f = fixture(),
    release = vi.spyOn(f.model.geometry, 'dispose')
  let deliver: ((model: Mesh) => void) | undefined
  const dispose = f.mount(
    () =>
      new Promise((resolve) => {
        deliver = resolve
      })
  )
  await vi.waitFor(() => expect(f.container.children).toHaveLength(1))
  dispose()
  deliver?.(f.model)
  await vi.waitFor(() => expect(release).toHaveBeenCalledOnce())
  expect(f.status).not.toHaveBeenCalledWith('ready')
  expect(f.frames.size).toBe(0)
})
test('contexto perdido encerra loop/entrada, foco não reativa uma sessão em erro', async () => {
  const f = fixture(),
    dispose = f.mount()
  await vi.waitFor(() => expect(f.status).toHaveBeenLastCalledWith('ready'))
  f.canvas.dispatchEvent(
    new Event('webglcontextlost', { cancelable: true })
  )
  expect(f.status).toHaveBeenLastCalledWith('error')
  expect(f.frames.size).toBe(0)
  window.dispatchEvent(new Event('focus'))
  expect(f.frames.size).toBe(0)
  dispose()
})
test('loop entrega tempo real ao controlador, pausa fora de foco e remove callbacks; falha não rearma RAF', () => {
  const f = framesFixture(),
    update = vi.fn(),
    render = vi.fn(),
    onError = vi.fn()
  const loop = createGameLoop(update, render, vi.fn(), onError)
  f.tick(10)
  f.tick(10000)
  expect(update).toHaveBeenLastCalledWith(9.99)
  window.dispatchEvent(new Event('blur'))
  expect(f.frames.size).toBe(0)
  window.dispatchEvent(new Event('focus'))
  expect(f.frames.size).toBe(1)
  render.mockImplementation(() => {
    throw new Error('GPU')
  })
  f.tick(10010)
  expect(onError).toHaveBeenCalledOnce()
  expect(f.frames.size).toBe(0)
  loop.dispose()
  window.dispatchEvent(new Event('focus'))
  expect(f.frames.size).toBe(0)
})
test('changing environment keeps canvas, avatar and player state; cleanup remains safe', async () => {
  const f = fixture(),
    dispose = f.mount()
  await vi.waitFor(() => expect(f.status).toHaveBeenLastCalledWith('ready'))
  f.tick(100)
  f.tick(400)
  const canvas = f.container.firstChild,
    before = f.snapshot.mock.lastCall![0]
  f.controller()?.environment?.({ hour: 22, weather: 'rain', paused: true })
  expect(f.snapshot.mock.lastCall![0].environment.weather).toBe('rain')
  for (let i = 1; i <= 120; i++) f.tick(400 + i * 100)
  const after = f.snapshot.mock.lastCall![0]
  expect(after.player.x).toBe(before.player.x)
  expect(after.player.z).toBe(before.player.z)
  expect(after.transport.parked).toEqual(before.transport.parked)
  expect(after.environment.hour).toBeCloseTo(22, 3)
  expect(after.environment.drops).toBeGreaterThan(250)
  expect(f.container.firstChild).toBe(canvas)
  expect(f.status).toHaveBeenCalledTimes(2)
  dispose()
  expect(f.frames.size).toBe(0)
})

test('entrada isolada aceita corrida, aliases e opostos; blur e desmontagem limpam teclas', () => {
  const canvas = document.createElement('canvas'),
    orbit = { yaw: 0, pitch: 0.3, distance: 5 },
    pause = vi.fn(),
    interact = vi.fn()
  const input = attachLabInput(canvas, orbit, pause, interact)
  function key(code: string, type = 'keydown') {
    canvas.dispatchEvent(
      new KeyboardEvent(type, { code, bubbles: true, cancelable: true })
    )
  }
  key('KeyE')
  for (const options of [
    { repeat: true },
    { ctrlKey: true },
    { isComposing: true }
  ])
    canvas.dispatchEvent(
      new KeyboardEvent('keydown', { code: 'KeyE', ...options })
    )
  expect(interact).toHaveBeenCalledOnce()
  key('KeyW')
  key('ArrowUp')
  key('ShiftLeft')
  expect(input.read()).toEqual({ forward: 1, right: 0, run: true })
  key('KeyS')
  expect(input.read().forward).toBe(0)
  window.dispatchEvent(new Event('blur'))
  expect(input.read()).toEqual({ forward: 0, right: 0, run: false })
  canvas.dispatchEvent(
    new WheelEvent('wheel', { deltaY: 100, cancelable: true })
  )
  expect(orbit.distance).toBeGreaterThan(5)
  input.dispose()
  key('KeyE')
  expect(interact).toHaveBeenCalledOnce()
  key('KeyW')
  expect(input.read().forward).toBe(0)
})
