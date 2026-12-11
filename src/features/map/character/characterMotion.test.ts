import { LngLat } from 'maplibre-gl'
import { expect, test } from 'vitest'
import { CHARACTER_CONFIG } from './characterConfig'
import { advanceCharacter, createCharacterState, MOVEMENT_CONFIG, offsetMeters } from './characterMotion'

// Haversine evita cancelamento numérico de acos em distâncias de poucos metros.
function distance(a: LngLat, b: LngLat) {
  const rad = Math.PI / 180
  const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lng - a.lng) * rad / 2) ** 2
  return 2 * 6371008.8 * Math.asin(Math.sqrt(h))
}

test.each([0, 45, 90, 180, 270])('caminha 1,5 m/s no rumo da câmera %s°, normalizando diagonais', (bearing) => {
  for (const input of [{ forward: 1, right: 0 }, { forward: 1, right: 1 }, { forward: 0, right: -1 }]) {
    const state = createCharacterState(CHARACTER_CONFIG)
    for (let step = 0; step < 100; step++) advanceCharacter(state, input, bearing, 0.01)
    expect(distance(new LngLat(CHARACTER_CONFIG.longitude, CHARACTER_CONFIG.latitude), new LngLat(state.longitude, state.latitude))).toBeCloseTo(1.5, 4)
    expect(state.distanceMeters).toBeCloseTo(1.5)
    const expected = (bearing + Math.atan2(input.right, input.forward) * 180 / Math.PI + 360) % 360
    expect(state.headingDegrees).toBeCloseTo(expected)
    expect(state.animation).toBe('walk')
  }
})

test.each([-60, 0, 60])('conversão em metros respeita a latitude %s°', (latitude) => {
  const next = offsetMeters(-48, latitude, 3, 4)
  expect(distance(new LngLat(-48, latitude), next)).toBeCloseTo(5, 4)
})

test('delta limitado e inválido não cria teleporte; parado mantém orientação', () => {
  const state = createCharacterState(CHARACTER_CONFIG)
  advanceCharacter(state, { forward: 1, right: 0 }, 90, 600)
  expect(state.distanceMeters).toBeCloseTo(1.5 * MOVEMENT_CONFIG.maxDeltaSeconds)
  for (const delta of [NaN, Infinity, -1, 0]) expect(advanceCharacter(state, { forward: 1, right: 0 }, 0, delta)).toBe(false)
  advanceCharacter(state, { forward: 0, right: 0 }, 0, 0.01)
  expect(state.animation).toBe('idle')
  expect(state.headingDegrees).toBe(90)
})

test.each([0, 90, 180, 270])('não atravessa limites em nenhuma borda: %s°', (bearing) => {
  const state = createCharacterState(CHARACTER_CONFIG)
  const config = { ...MOVEMENT_CONFIG, bounds: { west: state.longitude - 0.000001, east: state.longitude + 0.000001,
    south: state.latitude - 0.000001, north: state.latitude + 0.000001 } }
  for (let step = 0; step < 100; step++) advanceCharacter(state, { forward: 1, right: 0 }, bearing, 0.05, config)
  expect(state.longitude).toBeGreaterThanOrEqual(config.bounds.west)
  expect(state.longitude).toBeLessThanOrEqual(config.bounds.east)
  expect(state.latitude).toBeGreaterThanOrEqual(config.bounds.south)
  expect(state.latitude).toBeLessThanOrEqual(config.bounds.north)
  expect(state.atBoundary).toBe(true)
  expect(state.animation).toBe('idle')
})
