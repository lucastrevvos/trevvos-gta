import { expect, test } from 'vitest'
import {
  createSoundModel,
  soundPlan,
  attenuation,
  audioSettings,
  loadedSoundAnchors,
  SOUND_AREAS
} from './soundModel'
import { createEnvironment, readEnvironment } from './environment'

const player = {
  x: 0,
  y: 0,
  z: 0,
  speed: 0,
  distance: 0,
  grounded: true,
  animation: 'idle' as 'idle' | 'walk' | 'run'
}
const frame = (hour = 14, weather: 'clear' | 'rain' = 'clear') => ({
  player: { ...player },
  mode: 'foot' as 'foot' | 'bicycle',
  environment: readEnvironment(createEnvironment({ hour, weather })),
  listener: { x: 0, y: 2, z: 6 },
  anchors: [] as {
    id: string
    area: 'plaza' | 'figueira' | 'customs' | 'market'
    x: number
    y: number
    z: number
  }[]
})
test('coastal water occupies an existing spatial slot, fades by distance and respects mute', () => {
  const f = {
      ...frame(),
      anchors: [
        { id: 'coast/resident', area: 'coast' as const, x: 0, y: 0, z: 0 }
      ]
    },
    state = createSoundModel()
  const near = soundPlan(state, f, 0.05, true)
  expect(near.locals[0].sound).toBe('water')
  expect(near.locals.length).toBeLessThanOrEqual(2)
  expect(
    soundPlan(state, { ...f, listener: { x: 500, y: 0, z: 0 } }, 0.05, true)
      .locals
  ).toHaveLength(0)
  expect(soundPlan(state, f, 0.05, false).locals).toHaveLength(0)
})

test('day/night/rain layers are bounded and respond to actual environmental blends', () => {
  const s = createSoundModel(),
    day = soundPlan(s, frame(), 0.05, true),
    night = soundPlan(s, frame(22), 0.05, true),
    rain = soundPlan(s, frame(14, 'rain'), 0.05, true)
  expect(night.layers.urban).toBeLessThan(day.layers.urban)
  expect(night.layers.night).toBeGreaterThan(day.layers.night)
  expect(rain.layers.rain).toBeGreaterThan(day.layers.rain)
  expect(Object.values(rain.layers).every((v) => v >= 0 && v <= 0.3)).toBe(
    true
  )
})
test('distance, not requested speed or idle collision, triggers deterministic bounded foot impacts', () => {
  const s = createSoundModel(),
    f = frame()
  soundPlan(s, f, 0.05, true)
  f.player.speed = 1.5
  f.player.animation = 'walk'
  f.player.distance = 0.33
  expect(soundPlan(s, f, 0.05, true).steps).toHaveLength(0)
  f.player.distance = 0.67
  expect(soundPlan(s, f, 0.05, true).steps).toHaveLength(1)
  expect(soundPlan(s, f, 0.05, true).steps).toHaveLength(0)
  f.player.speed = 0
  f.player.distance = 0.68
  expect(soundPlan(s, f, 0.05, true).steps).toHaveLength(0)
  f.player.grounded = false
  f.player.distance = 2
  expect(soundPlan(s, f, 0.05, true).steps).toHaveLength(0)
})
test('run cadence, mounting, pause and suspended delta never produce a queued burst', () => {
  const s = createSoundModel(),
    f = frame()
  soundPlan(s, f, 0.05, true)
  f.player.speed = 4.5
  f.player.animation = 'run'
  f.player.distance = 1.1
  expect(soundPlan(s, f, 0.05, true).steps).toHaveLength(0)
  f.player.distance = 1.6
  expect(soundPlan(s, f, 0.05, true).steps).toHaveLength(1)
  f.mode = 'bicycle'
  f.player.distance = 10
  expect(soundPlan(s, f, 0.05, true).steps).toHaveLength(0)
  expect(soundPlan(s, f, 0.05, true).layers.bicycle).toBeGreaterThan(0)
  f.player.speed = 0
  expect(soundPlan(s, f, 0.05, true).layers.bicycle).toBe(0)
  f.mode = 'foot'
  f.player.distance = 100
  expect(soundPlan(s, f, 1, true).steps).toHaveLength(0)
  f.player.distance = 200
  expect(soundPlan(s, f, 0.05, false).steps).toHaveLength(0)
  expect(soundPlan(s, f, 0.05, true).steps).toHaveLength(0)
})
test('loaded spatial anchors are distance-ranked, capped and removed on retirement', () => {
  const s = createSoundModel(),
    f = frame()
  f.anchors = ['plaza', 'figueira', 'customs', 'market'].map((area, i) => ({
    id: area,
    area: area as (typeof f.anchors)[number]['area'],
    x: i * 20,
    y: 2,
    z: 0
  }))
  const plan = soundPlan(s, f, 0.05, true)
  expect(plan.locals).toHaveLength(2)
  expect(plan.locals[0].id).toBe('plaza')
  f.anchors = []
  expect(soundPlan(s, f, 0.05, true).locals).toHaveLength(0)
  expect(attenuation(0)).toBe(1)
  expect(attenuation(20)).toBeLessThan(attenuation(10))
  expect(attenuation(100)).toBe(0)
})
test('settings clamp finite values and keep activation opt-in', () => {
  const s = audioSettings()
  expect(s.enabled).toBe(false)
  expect(
    audioSettings({ ...s, master: 10, ambient: -1, motion: NaN })
  ).toMatchObject({ master: 1, ambient: 0, motion: 0.6 })
})

test('streaming derives only resident anchors at original metric positions and terrain heights', () => {
  const places = Object.values(SOUND_AREAS).map((spec, i) => ({
    id: spec.place,
    point: { x: i * 150, z: -i * 20 }
  }))
  const full = loadedSoundAnchors(places, () => 7)
  expect(full).toHaveLength(4)
  expect(full.map((p) => [p.x, p.z])).toEqual(
    places.map((p) => [p.point.x, p.point.z])
  )
  expect(full.map((p) => p.y)).toEqual([10, 10, 9, 9])
  expect(
    loadedSoundAnchors(places.slice(2), () => 7).map((p) => p.area)
  ).toEqual(['customs', 'market'])
  expect(
    loadedSoundAnchors([], () => {
      throw new Error('unloaded')
    })
  ).toEqual([])
  const s = createSoundModel(),
    f = frame()
  f.environment = { ...f.environment, rain: 0.5 }
  expect(soundPlan(s, f, 0.05, true).layers.rain).toBeCloseTo(0.12)
})
