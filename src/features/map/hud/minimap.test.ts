import type { GeoJSONFeature, Map as LibreMap } from 'maplibre-gl'
import { afterEach, expect, test, vi } from 'vitest'
import { CHARACTER_CONFIG } from '../character/characterConfig'
import { offsetMeters } from '../character/characterMotion'
import { attachMinimap, compassDirection, minimapPoint, minimapRoads, MINIMAP } from './minimap'

afterEach(() => { vi.useRealTimers() })
function line(points: [number, number][]): Pick<GeoJSONFeature, 'geometry'> {
  return { geometry: { type: 'LineString', coordinates: points.map(([east, north]) => {
    const coordinate = offsetMeters(CHARACTER_CONFIG.longitude, CHARACTER_CONFIG.latitude, east, north)
    return [coordinate.lng, coordinate.lat]
  }) } }
}

test('minimapa mantém norte/escala e vias reais, incluindo travessias sem vértices internos', () => {
  expect(minimapPoint(CHARACTER_CONFIG.longitude, CHARACTER_CONFIG.latitude)).toEqual({ x: 0, y: 0 })
  const north = offsetMeters(CHARACTER_CONFIG.longitude, CHARACTER_CONFIG.latitude, 0, 10)
  expect(minimapPoint(north.lng, north.lat).y).toBeCloseTo(-10)
  const road = line([[-200, 0], [200, 0]])
  const paths = minimapRoads([road, road, line([[1000, 1000], [2000, 2000]])])
  expect(paths).toHaveLength(1)
  expect(paths[0]).toContain('M-200.0,0.0L200.0,0.0')
  expect(compassDirection(360)).toBe('N')
  expect(compassDirection(-90)).toBe('O')
  expect(compassDirection(135)).toBe('SE')
})

test('geometria volumosa obedece orçamento e ausência de vias não inventa mapa', () => {
  expect(minimapRoads([])).toEqual([])
  const paths = minimapRoads(Array.from({ length: 1000 }, (_, i) => line([[-20, i / 10], [20, i / 10]])))
  expect(paths.length).toBeLessThanOrEqual(MINIMAP.maxPaths)
  const commands = paths.join('').match(/[ML]/g)?.length ?? 0
  expect(commands).toBeLessThanOrEqual(MINIMAP.maxPoints)
})

test('reutiliza fonte carregada, limita consultas por eventos, ignora DEM e limpa timeout/listeners', () => {
  vi.useFakeTimers()
  const listeners = new Map<string, Set<(event?: object) => void>>()
  const map = {
    querySourceFeatures: vi.fn(() => [line([[-10, 0], [10, 0]])]),
    on(event: string, callback: (event?: object) => void) { if (!listeners.has(event)) listeners.set(event, new Set()); listeners.get(event)?.add(callback) },
    off(event: string, callback: (event?: object) => void) { listeners.get(event)?.delete(callback) },
  }
  const publish = vi.fn()
  const dispose = attachMinimap(map as unknown as LibreMap, publish)
  for (let i = 0; i < 100; i++) listeners.get('sourcedata')?.forEach((callback) => callback({ sourceId: 'city' }))
  vi.advanceTimersByTime(1000)
  expect(map.querySourceFeatures).toHaveBeenCalledExactlyOnceWith('city', { sourceLayer: 'transportation' })
  expect(publish).toHaveBeenCalledOnce()
  listeners.get('sourcedata')?.forEach((callback) => callback({ sourceId: 'ground-elevation' }))
  expect(vi.getTimerCount()).toBe(0)
  listeners.get('sourcedata')?.forEach((callback) => callback({ sourceId: 'city' }))
  vi.advanceTimersByTime(1000)
  expect(publish).toHaveBeenCalledOnce()
  listeners.get('sourcedata')?.forEach((callback) => callback({ sourceId: 'city' }))
  dispose(); dispose()
  vi.advanceTimersByTime(1000)
  expect(map.querySourceFeatures).toHaveBeenCalledTimes(2)
  expect([...listeners.values()].every((set) => set.size === 0)).toBe(true)
  expect(vi.getTimerCount()).toBe(0)
})
