import { expect, test } from 'vitest'
import {
  createEnvironment,
  setEnvironment,
  tickEnvironment,
  readEnvironment
} from './environment'

test('virtual clock wraps 24h and advances equally at 10/60/144Hz', () => {
  for (const hz of [10, 60, 144]) {
    const s = createEnvironment({ hour: 23.99, rate: 3600 })
    for (let i = 0; i < hz; i++) tickEnvironment(s, 1 / hz)
    expect(readEnvironment(s).hour).toBeCloseTo(0.99, 8)
  }
})
test('pause and rate zero stop time, weather can still settle; suspended/invalid delta never jumps', () => {
  const s = createEnvironment({ hour: 14, paused: true })
  setEnvironment(s, { weather: 'rain' })
  for (let i = 0; i < 120; i++) tickEnvironment(s, 0.1)
  expect(readEnvironment(s).hour).toBe(14)
  expect(readEnvironment(s).rain).toBeGreaterThan(0.98)
  for (const dt of [2, Infinity, NaN, -1]) tickEnvironment(s, dt)
  expect(readEnvironment(s).hour).toBe(14)
  setEnvironment(s, { paused: false, rate: 0 })
  tickEnvironment(s, 0.1)
  expect(readEnvironment(s).hour).toBe(14)
})
test('manual time blends over the shortest midnight arc and settles while paused', () => {
  const s = createEnvironment({ hour: 23.9, paused: true })
  setEnvironment(s, { hour: 0.1 })
  tickEnvironment(s, 0.1)
  expect(readEnvironment(s).hour).toBeGreaterThan(23.9)
  for (let i = 0; i < 160; i++) tickEnvironment(s, 0.1)
  expect(readEnvironment(s).hour).toBeCloseTo(0.1, 4)
})
test('weather transitions continuously, wetness dries gradually and effects do not alter conditions', () => {
  const s = createEnvironment({ paused: true })
  setEnvironment(s, { weather: 'cloudy' })
  for (let i = 0; i < 20; i++) tickEnvironment(s, 0.1)
  expect(readEnvironment(s).cloud).toBeGreaterThan(0.4)
  expect(readEnvironment(s).cloud).toBeLessThan(0.7)
  expect(readEnvironment(s).rain).toBe(0)
  setEnvironment(s, { weather: 'rain' })
  tickEnvironment(s, 0.1)
  expect(readEnvironment(s).rain).toBeGreaterThan(0)
  expect(readEnvironment(s).rain).toBeLessThan(0.1)
  for (let i = 0; i < 300; i++) tickEnvironment(s, 0.1)
  setEnvironment(s, { weather: 'clear', effects: false })
  tickEnvironment(s, 0.1)
  expect(readEnvironment(s).wetness).toBeGreaterThan(0.9)
  for (let i = 0; i < 400; i++) tickEnvironment(s, 0.1)
  expect(readEnvironment(s).rain).toBeLessThan(0.001)
  expect(readEnvironment(s).wetness).toBeLessThan(0.2)
  expect(readEnvironment(s).effects).toBe(false)
})
test('bounded defaults, invalid controls, detached immutable contract and daylight', () => {
  const s = createEnvironment()
  expect(readEnvironment(s)).toMatchObject({
    hour: 14,
    rate: 60,
    paused: false,
    weather: 'clear'
  })
  setEnvironment(s, { hour: NaN, rate: Infinity })
  expect(readEnvironment(s).hour).toBe(14)
  setEnvironment(s, { rate: 1e8 })
  expect(readEnvironment(s).rate).toBe(3600)
  const noon = readEnvironment(createEnvironment({ hour: 12 })),
    night = readEnvironment(createEnvironment({ hour: 0 }))
  expect(noon.daylight).toBeGreaterThan(0.95)
  expect(night.daylight).toBe(0)
  expect(Object.isFrozen(noon)).toBe(true)
  expect(noon.hour).toBe(12)
})
