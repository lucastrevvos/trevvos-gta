import { StrictMode } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { MapOptions } from 'maplibre-gl'
import { WorldMap } from './WorldMap'
import { INITIAL_MAP_VIEW, MAP_LOAD_TIMEOUT_MS } from './mapConfig'
import { TERRAIN_SOURCE_ID } from './terrain'

const engine = vi.hoisted(() => {
  const state = { failConstructor: false, failControl: false }
  const instances: FakeMap[] = []

  class FakeMap {
    listeners = new Map<string, Set<(event?: unknown) => void>>()
    canvas = document.createElement('canvas')
    center = { lng: -48.5482, lat: -27.5969 }
    zoom = 13.5
    bearing = -18
    pitch = 0
    features: { properties: Record<string, unknown> }[] = [{ properties: { render_height: 30, render_min_height: 3 } }]
    elevation: number | null = 120

    constructor(public options: MapOptions) {
      const container = options.container
      if (typeof container !== 'string') container.append(this.canvas)
      if (state.failConstructor) throw new Error('WebGL unavailable')
      instances.push(this)
    }

    on = vi.fn((event: string, callback: (event?: unknown) => void) => {
      if (!this.listeners.has(event)) this.listeners.set(event, new Set())
      this.listeners.get(event)?.add(callback)
      return this
    })
    off = vi.fn((event: string, callback: (event?: unknown) => void) => {
      this.listeners.get(event)?.delete(callback)
      return this
    })
    addControl = vi.fn(() => {
      if (state.failControl) throw new Error('Control setup failed')
      return this
    })
    remove = vi.fn(() => this.canvas.remove())
    getCenter = vi.fn(() => this.center)
    getZoom = () => this.zoom
    getBearing = () => this.bearing
    getPitch = () => this.pitch
    setLayoutProperty = vi.fn()
    setMaxPitch = vi.fn()
    easeTo = vi.fn((options: { pitch: number; zoom: number }) => {
      this.pitch = options.pitch
      this.zoom = options.zoom
      this.emit('moveend')
    })
    setPitch = vi.fn((pitch: number) => { this.pitch = pitch; this.emit('moveend') })
    addSource = vi.fn()
    removeSource = vi.fn()
    setTerrain = vi.fn()
    queryRenderedFeatures = vi.fn(() => this.features)
    queryTerrainElevation = vi.fn(() => this.elevation)
    emit(event: string, payload?: unknown) { this.listeners.get(event)?.forEach((callback) => callback(payload)) }
  }

  return { Map: FakeMap, instances, state, NavigationControl: vi.fn(), setWorkerUrl: vi.fn() }
})

vi.mock('maplibre-gl', async (importOriginal) => ({ ...await importOriginal<typeof import('maplibre-gl')>(), ...engine }))
vi.mock('./character/characterSession', () => ({ attachCharacter: vi.fn(() => vi.fn()) }))
vi.mock('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url', () => ({ default: '/map-worker.js' }))

beforeEach(() => {
  vi.useFakeTimers()
  engine.instances.length = 0
  engine.state.failConstructor = false
  engine.state.failControl = false
  engine.NavigationControl.mockClear()
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

function currentMap() {
  const map = engine.instances.at(-1)
  if (!map) throw new Error('Expected a mounted map')
  return map
}

test('inicia em Florianópolis com controles de navegação e atribuição permanente', () => {
  render(<WorldMap />)
  expect(currentMap().options).toMatchObject({
    center: [INITIAL_MAP_VIEW.longitude, INITIAL_MAP_VIEW.latitude],
    zoom: INITIAL_MAP_VIEW.zoom, bearing: INITIAL_MAP_VIEW.bearing,
    keyboard: true, dragPan: true, dragRotate: true, touchZoomRotate: true,
    pitch: 0, maxPitch: 0,
  })
  expect(engine.NavigationControl).toHaveBeenCalledWith({ showZoom: true, showCompass: true, visualizePitch: true })
  expect(currentMap().addControl).toHaveBeenCalledWith(expect.anything(), 'top-right')
  expect(screen.getByRole('status', { name: 'Estado do mapa' })).toHaveTextContent('Carregando mapa')
  for (const name of ['OpenFreeMap', '© OpenMapTiles', '© OpenStreetMap contributors']) {
    expect(screen.getByRole('link', { name })).toBeVisible()
  }
})

test('informa o carregamento e atualiza coordenadas, zoom e rotação após navegação', () => {
  render(<WorldMap />)
  const map = currentMap()
  act(() => map.emit('load'))
  expect(screen.getByRole('status', { name: 'Estado do mapa' })).toHaveTextContent('Mapa carregado')
  expect(vi.getTimerCount()).toBe(0)
  map.center = { lng: -48.6, lat: -27.7 }
  map.zoom = 15
  map.bearing = 32
  act(() => map.emit('moveend'))
  expect(screen.getByLabelText('Posição do mapa')).toHaveTextContent('-27.7000000 / -48.6000000')
  expect(screen.getByLabelText('Zoom do mapa')).toHaveTextContent('15.0')
  expect(screen.getByLabelText('Rotação do mapa')).toHaveTextContent('32°')
})

test('mantém feedback de erro de tiles mesmo após load e permite nova tentativa', () => {
  render(<WorldMap />)
  const first = currentMap()
  act(() => { first.emit('error'); first.emit('load') })
  expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível carregar')
  expect(screen.getByRole('link', { name: '© OpenStreetMap contributors' })).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
  expect(first.remove).toHaveBeenCalledTimes(1)
  expect(currentMap()).not.toBe(first)
  expect(screen.getByRole('status', { name: 'Estado do mapa' })).toHaveTextContent('Carregando mapa')
  act(() => currentMap().emit('load'))
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('informa falhas tardias, depois do primeiro carregamento', () => {
  render(<WorldMap />)
  act(() => { currentMap().emit('load'); currentMap().emit('error') })
  expect(screen.getByRole('alert')).toBeVisible()
})

test('oferece recuperação quando o provedor não responde no prazo', () => {
  render(<WorldMap />)
  act(() => vi.advanceTimersByTime(MAP_LOAD_TIMEOUT_MS))
  expect(screen.getByRole('alert')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeEnabled()
})

test('trata falha de WebGL, remove DOM parcial e permite tentar novamente', () => {
  engine.state.failConstructor = true
  const { container } = render(<WorldMap />)
  expect(screen.getByRole('alert')).toBeVisible()
  expect(container.querySelectorAll('canvas')).toHaveLength(0)
  engine.state.failConstructor = false
  fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
  act(() => currentMap().emit('load'))
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('libera também uma instância cujo setup de controles falhou', () => {
  engine.state.failControl = true
  const { unmount } = render(<WorldMap />)
  const map = currentMap()
  expect(screen.getByRole('alert')).toBeVisible()
  expect(map.remove).toHaveBeenCalledTimes(1)
  unmount()
  expect(map.remove).toHaveBeenCalledTimes(1)
  expect(vi.getTimerCount()).toBe(0)
})

test('StrictMode remove a primeira instância e deixa apenas uma ativa até desmontar', () => {
  const { container, unmount } = render(<StrictMode><WorldMap /></StrictMode>)
  expect(engine.instances).toHaveLength(2)
  const first = engine.instances[0]
  const active = currentMap()
  expect(first.remove).toHaveBeenCalledTimes(1)
  expect(active.remove).not.toHaveBeenCalled()
  expect(container.querySelectorAll('canvas')).toHaveLength(1)
  const lateLoad = [...(active.listeners.get('load') ?? [])][0]
  unmount()
  expect(active.remove).toHaveBeenCalledTimes(1)
  expect([...active.listeners.values()].every((listeners) => listeners.size === 0)).toBe(true)
  act(() => lateLoad?.())
  expect(active.getCenter).not.toHaveBeenCalled()
  expect(vi.getTimerCount()).toBe(0)
})

test('não recria por identidade de props e limpa a sessão ao mudar a posição configurada', () => {
  const { rerender } = render(<WorldMap initialView={{ ...INITIAL_MAP_VIEW }} />)
  const first = currentMap()
  rerender(<WorldMap initialView={{ ...INITIAL_MAP_VIEW }} />)
  expect(engine.instances).toHaveLength(1)
  rerender(<WorldMap initialView={{ longitude: -43.17, latitude: -22.9, zoom: 12, bearing: 0 }} locationName="Rio de Janeiro" />)
  expect(first.remove).toHaveBeenCalledTimes(1)
  expect(currentMap().options.center).toEqual([-43.17, -22.9])
  expect(screen.getByRole('heading', { name: 'Rio de Janeiro' })).toBeVisible()
})

function activate3D() {
  act(() => currentMap().emit('load'))
  fireEvent.click(screen.getByText('Visão 2D / 3D'))
  act(() => vi.advanceTimersByTime(0)) // Evento toggle assíncrono do <details> no jsdom.
  fireEvent.click(screen.getByRole('button', { name: 'Edifícios 3D' }))
}

test('preserva 2D por padrão e alterna 3D/câmera sem recriar a instância', () => {
  render(<WorldMap />)
  const map = currentMap()
  expect(map.addSource).not.toHaveBeenCalled()
  activate3D()
  expect(map.setLayoutProperty).toHaveBeenLastCalledWith('city-buildings-3d', 'visibility', 'visible')
  expect(screen.getByLabelText('Inclinação atual')).toHaveTextContent('55°')
  act(() => map.emit('idle'))
  expect(screen.getByRole('status', { name: 'Cobertura 3D' })).toHaveTextContent('Edifícios disponíveis')
  fireEvent.change(screen.getByRole('slider', { name: 'Inclinação da câmera' }), { target: { value: '30' } })
  expect(screen.getByLabelText('Inclinação atual')).toHaveTextContent('30°')
  fireEvent.click(screen.getByRole('button', { name: 'Mapa 2D' }))
  expect(map.setLayoutProperty).toHaveBeenLastCalledWith('city-buildings-3d', 'visibility', 'none')
  expect(map.pitch).toBe(0)
  expect(map.easeTo).toHaveBeenLastCalledWith(expect.objectContaining({ padding: { top: 0, bottom: 0, left: 0, right: 0 } }))
  expect(map.center).toEqual({ lng: -48.5482, lat: -27.5969 })
  expect(engine.instances).toHaveLength(1)
})

test('regiões sem edifícios preservam o mapa base e zoom distante pede aproximação', () => {
  render(<WorldMap />)
  currentMap().features = []
  activate3D()
  act(() => currentMap().emit('idle'))
  expect(screen.getByRole('status', { name: 'Cobertura 3D' })).toHaveTextContent('Mapa base preservado')
  currentMap().zoom = 10
  act(() => currentMap().emit('idle'))
  expect(screen.getByRole('status', { name: 'Cobertura 3D' })).toHaveTextContent('Aproxime')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('seleção distingue alturas do provedor e estimativas locais sem altura disponível', () => {
  render(<WorldMap />)
  activate3D()
  act(() => currentMap().emit('click', { point: { x: 100, y: 100 } }))
  expect(screen.getByLabelText('Edificação selecionada')).toHaveTextContent('30.0 m · base: 3.0 m')
  expect(screen.getByLabelText('Edificação selecionada')).toHaveTextContent('não distinguível')
  currentMap().features = [{ properties: {} }]
  act(() => currentMap().emit('click', { point: { x: 100, y: 100 } }))
  expect(screen.getByLabelText('Edificação selecionada')).toHaveTextContent('6.0 m')
  expect(screen.getByLabelText('Edificação selecionada')).toHaveTextContent('Estimativa local')
})

test('falha do DEM remove relevo e mantém mapa e edifícios disponíveis', () => {
  render(<WorldMap />)
  activate3D()
  const map = currentMap()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Relevo experimental' }))
  expect(map.setTerrain).toHaveBeenCalledWith({ source: TERRAIN_SOURCE_ID, exaggeration: 1 })
  act(() => map.emit('error', { sourceId: TERRAIN_SOURCE_ID }))
  expect(screen.getByRole('status', { name: 'Estado do relevo' })).toHaveTextContent('Base plana preservada')
  expect(screen.getByRole('status', { name: 'Estado do mapa' })).toHaveTextContent('Mapa carregado')
  expect(map.setTerrain).toHaveBeenLastCalledWith(null)
  expect(map.removeSource).toHaveBeenCalledWith(TERRAIN_SOURCE_ID)
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('DEM aceita zero no nível do mar e voltar a 2D libera fonte e timers', () => {
  render(<WorldMap />)
  activate3D()
  const map = currentMap()
  map.elevation = 0
  fireEvent.click(screen.getByRole('checkbox', { name: 'Relevo experimental' }))
  act(() => map.emit('idle'))
  expect(screen.getByRole('status', { name: 'Estado do relevo' })).toHaveTextContent('DEM aprox. 0 m')
  fireEvent.click(screen.getByRole('button', { name: 'Mapa 2D' }))
  expect(map.removeSource).toHaveBeenCalledWith(TERRAIN_SOURCE_ID)
  expect(vi.getTimerCount()).toBe(0)
})

test('DEM sem cobertura, timeout e desmontagem têm fallback e liberação', () => {
  const { unmount } = render(<StrictMode><WorldMap /></StrictMode>)
  activate3D()
  const map = currentMap()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Relevo experimental' }))
  act(() => vi.advanceTimersByTime(MAP_LOAD_TIMEOUT_MS))
  expect(screen.getByRole('status', { name: 'Estado do relevo' })).toHaveTextContent('Base plana preservada')
  fireEvent.click(screen.getByRole('checkbox', { name: 'Relevo experimental' }))
  map.elevation = null
  act(() => map.emit('idle'))
  expect(screen.getByRole('checkbox', { name: 'Relevo experimental' })).not.toBeChecked()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Relevo experimental' }))
  unmount()
  expect(map.remove).toHaveBeenCalledTimes(1)
  expect(map.removeSource).toHaveBeenCalledTimes(3)
  expect([...map.listeners.values()].every((listeners) => listeners.size === 0)).toBe(true)
  expect(vi.getTimerCount()).toBe(0)
})
