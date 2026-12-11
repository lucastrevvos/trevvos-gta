import { BoxGeometry, Group, Matrix4, Mesh, MeshStandardMaterial, type Object3D } from 'three'
import type { CustomRenderMethodInput, Map as LibreMap } from 'maplibre-gl'
import { expect, test, vi } from 'vitest'
import { CHARACTER_CONFIG } from './characterConfig'
import { createCharacterLayer } from './characterLayer'
import { createCharacterState } from './characterMotion'

function fixture() {
  const listeners = new Map<string, Set<() => void>>()
  const ground = { enabled: false, elevation: null as number | null }
  const map = {
    getCanvas: () => document.createElement('canvas'),
    getTerrain: () => ground.enabled ? { source: 'ground-elevation' } : null,
    queryTerrainElevation: vi.fn(() => ground.elevation),
    triggerRepaint: vi.fn(),
    on: (event: string, callback: () => void) => { if (!listeners.has(event)) listeners.set(event, new Set()); listeners.get(event)?.add(callback) },
    off: (event: string, callback: () => void) => { listeners.get(event)?.delete(callback) },
  }
  const framebuffer = {} as WebGLFramebuffer
  const gl = {
    FRAMEBUFFER_BINDING: 1, VIEWPORT: 2, FRAMEBUFFER: 3,
    getParameter: (name: number) => name === 1 ? framebuffer : new Int32Array([0, 0, 800, 600]),
    bindFramebuffer: vi.fn(), viewport: vi.fn(),
  }
  const renderer = { autoClear: true, resetState: vi.fn(), setViewport: vi.fn(), render: vi.fn(), dispose: vi.fn() }
  const model = new Group()
  const geometry = new BoxGeometry(1, 1.75, 1)
  const releaseGeometry = vi.spyOn(geometry, 'dispose')
  model.add(new Mesh(geometry, new MeshStandardMaterial()))
  const status = vi.fn()
  const onGround = vi.fn()
  return { map, gl, renderer, model, status, onGround, ground, listeners, releaseGeometry, framebuffer,
    owner: map as unknown as LibreMap, context: gl as unknown as WebGL2RenderingContext }
}
const input = { defaultProjectionData: { mainMatrix: new Matrix4().elements } } as unknown as CustomRenderMethodInput

test('compartilha canvas/contexto/profundidade e libera renderer, modelo e listeners', async () => {
  const f = fixture()
  const factory = vi.fn(() => f.renderer)
  const layer = createCharacterLayer(CHARACTER_CONFIG, { onCharacterStatus: f.status, onCharacterGround: f.onGround }, {
    load: async () => f.model, renderer: factory,
  })
  layer.onAdd?.(f.owner, f.context)
  await vi.waitFor(() => expect(f.status).toHaveBeenCalledWith('ready'))
  expect(layer.renderingMode).toBe('3d')
  expect(factory).toHaveBeenCalledWith(expect.any(HTMLCanvasElement), f.context)
  expect(f.renderer.autoClear).toBe(false)
  layer.render(f.context, input)
  expect(f.renderer.render).toHaveBeenCalledTimes(1)
  expect(f.gl.bindFramebuffer).toHaveBeenLastCalledWith(f.gl.FRAMEBUFFER, f.framebuffer)
  layer.onRemove?.(f.owner, f.context)
  layer.onRemove?.(f.owner, f.context)
  expect(f.renderer.dispose).toHaveBeenCalledTimes(1)
  expect(f.releaseGeometry).toHaveBeenCalledTimes(1)
  expect([...f.listeners.values()].every((set) => set.size === 0)).toBe(true)
  layer.render(f.context, input)
  expect(f.renderer.render).toHaveBeenCalledTimes(1)
})

test('movimento consulta terreno nas novas coordenadas e não repinta continuamente em idle', async () => {
  const f = fixture()
  const state = createCharacterState(CHARACTER_CONFIG)
  f.ground.enabled = true
  f.ground.elevation = 2
  const layer = createCharacterLayer(CHARACTER_CONFIG, { onCharacterStatus: f.status }, {
    load: async () => f.model, renderer: () => f.renderer,
  }, state)
  layer.onAdd?.(f.owner, f.context)
  await vi.waitFor(() => expect(f.status).toHaveBeenCalledWith('ready'))
  state.longitude += 0.00001
  state.headingDegrees = 90
  state.animation = 'walk'
  layer.updateCharacter()
  expect(f.map.queryTerrainElevation).toHaveBeenLastCalledWith([state.longitude, state.latitude])
  const count = f.map.triggerRepaint.mock.calls.length
  layer.render(f.context, input)
  f.listeners.get('idle')?.forEach((callback) => callback())
  expect(f.map.triggerRepaint).toHaveBeenCalledTimes(count)
  layer.onRemove?.(f.owner, f.context)
  layer.updateCharacter()
  expect(f.map.triggerRepaint).toHaveBeenCalledTimes(count)
})

test('oculta durante DEM pendente e reage ao solo disponível e ao retorno à base plana', async () => {
  const f = fixture()
  f.ground.enabled = true
  const layer = createCharacterLayer(CHARACTER_CONFIG, { onCharacterStatus: f.status, onCharacterGround: f.onGround }, {
    load: async () => f.model, renderer: () => f.renderer,
  })
  layer.onAdd?.(f.owner, f.context)
  await vi.waitFor(() => expect(f.status).toHaveBeenCalledWith('ready'))
  layer.render(f.context, input)
  expect(f.renderer.render).not.toHaveBeenCalled()
  f.ground.elevation = 9
  f.listeners.get('idle')?.forEach((callback) => callback())
  expect(f.onGround).toHaveBeenLastCalledWith({ kind: 'terrain', elevation: 9 })
  layer.render(f.context, input)
  expect(f.renderer.render).toHaveBeenCalledTimes(1)
  f.ground.enabled = false
  f.listeners.get('terrain')?.forEach((callback) => callback())
  expect(f.onGround).toHaveBeenLastCalledWith({ kind: 'flat', elevation: 0 })
  layer.onRemove?.(f.owner, f.context)
})

test('resposta tardia após desmontagem é descartada, abortada e liberada', async () => {
  const f = fixture()
  let deliver: ((model: Object3D) => void) | undefined
  let signal: AbortSignal | undefined
  const layer = createCharacterLayer(CHARACTER_CONFIG, { onCharacterStatus: f.status }, {
    load: (currentSignal) => { signal = currentSignal; return new Promise((resolve) => { deliver = resolve }) },
    renderer: () => f.renderer,
  })
  layer.onAdd?.(f.owner, f.context)
  layer.onRemove?.(f.owner, f.context)
  expect(signal?.aborted).toBe(true)
  deliver?.(f.model)
  await vi.waitFor(() => expect(f.releaseGeometry).toHaveBeenCalledTimes(1))
  expect(f.status).not.toHaveBeenCalled()
})

test('falhas de modelo ou renderização geram feedback sem lançar no mapa', async () => {
  const f = fixture()
  const broken = createCharacterLayer(CHARACTER_CONFIG, { onCharacterStatus: f.status }, {
    load: async () => { throw new Error('GLB inválido') }, renderer: () => f.renderer,
  })
  broken.onAdd?.(f.owner, f.context)
  await vi.waitFor(() => expect(f.status).toHaveBeenCalledWith('error'))
  broken.onRemove?.(f.owner, f.context)
  expect(f.renderer.dispose).toHaveBeenCalledTimes(1)

  const g = fixture()
  const layer = createCharacterLayer(CHARACTER_CONFIG, { onCharacterStatus: g.status }, { load: async () => g.model, renderer: () => g.renderer })
  layer.onAdd?.(g.owner, g.context)
  await vi.waitFor(() => expect(g.status).toHaveBeenCalledWith('ready'))
  g.renderer.render.mockImplementation(() => { throw new Error('GPU falhou') })
  expect(() => layer.render(g.context, input)).not.toThrow()
  expect(g.status).toHaveBeenLastCalledWith('error')
  layer.onRemove?.(g.owner, g.context)
})
