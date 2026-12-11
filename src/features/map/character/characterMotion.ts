import { MercatorCoordinate } from 'maplibre-gl'
import type { CharacterConfig } from './characterConfig'

export const MOVEMENT_CONFIG = {
  speedMetersPerSecond: 1.5,
  maxDeltaSeconds: 0.05,
  // Limite virtual conservador na Praça XV; não descreve obstáculos físicos.
  bounds: { west: -48.55005, east: -48.54945, south: -27.5978, north: -27.5972 },
} as const

export interface MovementConfig {
  speedMetersPerSecond: number
  maxDeltaSeconds: number
  bounds: { west: number; east: number; south: number; north: number }
}
export interface CharacterState {
  longitude: number
  latitude: number
  headingDegrees: number
  animation: 'idle' | 'walk'
  distanceMeters: number
  atBoundary: boolean
  speedMetersPerSecond: number
}
export interface MovementInput { forward: number; right: number }

export function createCharacterState(config: CharacterConfig): CharacterState {
  return { longitude: config.longitude, latitude: config.latitude, headingDegrees: config.headingDegrees,
    animation: 'idle', distanceMeters: 0, atBoundary: false, speedMetersPerSecond: 0 }
}

export function offsetMeters(longitude: number, latitude: number, east: number, north: number) {
  const coordinate = MercatorCoordinate.fromLngLat([longitude, latitude])
  const unit = coordinate.meterInMercatorCoordinateUnits()
  return new MercatorCoordinate(coordinate.x + east * unit, coordinate.y - north * unit).toLngLat()
}

export function advanceCharacter(state: CharacterState, input: MovementInput, bearing: number,
  deltaSeconds: number, config: MovementConfig = MOVEMENT_CONFIG): boolean {
  const magnitude = Math.hypot(input.forward, input.right)
  const dt = Math.max(0, Math.min(Number.isFinite(deltaSeconds) ? deltaSeconds : 0, config.maxDeltaSeconds))
  state.animation = 'idle'
  state.speedMetersPerSecond = 0
  state.atBoundary = false
  if (!magnitude || !dt) return false
  const angle = bearing * Math.PI / 180
  const east = (input.forward * Math.sin(angle) + input.right * Math.cos(angle)) / magnitude
  const north = (input.forward * Math.cos(angle) - input.right * Math.sin(angle)) / magnitude
  const distance = Math.max(0, config.speedMetersPerSecond) * dt
  const next = offsetMeters(state.longitude, state.latitude, east * distance, north * distance)
  // Recusar o passo inteiro mantém velocidade/direção previsíveis nas bordas.
  const { west, east: limitEast, south, north: limitNorth } = config.bounds
  if (next.lng < west || next.lng > limitEast || next.lat < south || next.lat > limitNorth) {
    state.atBoundary = true
    return false
  }
  state.longitude = next.lng
  state.latitude = next.lat
  state.headingDegrees = (Math.atan2(east, north) * 180 / Math.PI + 360) % 360
  state.distanceMeters += distance
  state.animation = 'walk'
  state.speedMetersPerSecond = Math.max(0, config.speedMetersPerSecond)
  return true
}
