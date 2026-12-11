import { StrictMode } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { MapOptions } from 'maplibre-gl'
import { WorldMap } from './WorldMap'
import { INITIAL_MAP_VIEW, MAP_LOAD_TIMEOUT_MS } from './mapConfig'

const engine = vi.hoisted(() => {
  const state = { failConstructor: false, failControl: false }
  const instances: FakeMap[] = []

  class FakeMap {
    listeners = new Map<string, Set<() => void>>()
    canvas = document.createElement('canvas')
    center = { lng: -48.5482, lat: -27.5969 }
    zoom = 13.5
    bearing = -18

    constructor(public options: MapOptions) {
      const container = options.container
      if (typeof container !== 'string') container.append(this.canvas)
      if (state.failConstructor) throw new Error('WebGL unavailable')
      instances.push(this)
    }

    on = vi.fn((event: string, callback: () => void) => {
      if (!this.listeners.has(event)) this.listeners.set(event, new Set())
      this.listeners.get(event)?.add(callback)
      return this
    })
    off = vi.fn((event: string, callback: () => void) => {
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
    emit(event: string) { this.listeners.get(event)?.forEach((callback) => callback()) }
  }

  return { Map: FakeMap, instances, state, NavigationControl: vi.fn(), setWorkerUrl: vi.fn() }
})

vi.mock('maplibre-gl', () => engine)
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
  expect(engine.NavigationControl).toHaveBeenCalledWith({ showZoom: true, showCompass: true })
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
  expect(screen.getByLabelText('Posição do mapa')).toHaveTextContent('-27.7000 / -48.6000')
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
