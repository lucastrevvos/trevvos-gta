// Local simulated conditions. No React, renderer, real clock or network dependency.
export type Weather = 'clear' | 'cloudy' | 'rain'
export interface EnvironmentCommand {
  hour?: number
  rate?: number
  paused?: boolean
  weather?: Weather
  effects?: boolean
}
export const ENVIRONMENT_PRESETS = {
  morning: 8,
  afternoon: 14,
  sunset: 17.5,
  night: 22
} as const
const wrap = (hour: number) => ((hour % 24) + 24) % 24
export function createEnvironment(options: EnvironmentCommand = {}) {
  const state = {
    hour: 14,
    targetHour: null as number | null,
    rate: 60,
    paused: false,
    weather: 'clear' as Weather,
    cloud: 0,
    rain: 0,
    wetness: 0,
    effects: true
  }
  setEnvironment(state, options)
  if (state.targetHour !== null) {
    state.hour = state.targetHour
    state.targetHour = null
  }
  state.cloud =
    state.weather === 'rain' ? 1 : state.weather === 'cloudy' ? 0.8 : 0
  state.rain = state.weather === 'rain' ? 1 : 0
  state.wetness = state.rain
  return state
}
export type EnvironmentState = ReturnType<typeof createEnvironment>
export function setEnvironment(
  s: EnvironmentState,
  command: EnvironmentCommand
) {
  if (Number.isFinite(command.hour)) s.targetHour = wrap(command.hour!)
  if (Number.isFinite(command.rate))
    s.rate = Math.max(0, Math.min(3600, command.rate!))
  if (command.paused !== undefined) s.paused = command.paused
  if (command.effects !== undefined) s.effects = command.effects
  if (
    command.weather &&
    ['clear', 'cloudy', 'rain'].includes(command.weather)
  )
    s.weather = command.weather
}
export function tickEnvironment(s: EnvironmentState, delta: number) {
  // Ignore suspension; no offline catch-up. Pause stops time, not UI/weather blends.
  if (!Number.isFinite(delta) || delta <= 0 || delta > 0.25) return
  const advance = s.paused ? 0 : (delta * s.rate) / 3600
  s.hour = wrap(s.hour + advance)
  if (s.targetHour !== null) {
    s.targetHour = wrap(s.targetHour + advance)
    const difference = ((s.targetHour - s.hour + 36) % 24) - 12
    s.hour = wrap(s.hour + difference * -Math.expm1(-delta / 1.2))
    if (Math.abs(difference) < 1 / 3600) {
      s.hour = s.targetHour
      s.targetHour = null
    }
  }
  s.cloud +=
    ((s.weather === 'rain' ? 1 : s.weather === 'cloudy' ? 0.8 : 0) -
      s.cloud) *
    -Math.expm1(-delta / 2)
  s.rain +=
    ((s.weather === 'rain' ? 1 : 0) - s.rain) * -Math.expm1(-delta / 2)
  s.wetness +=
    (s.rain - s.wetness) *
    -Math.expm1(-delta / (s.rain > s.wetness ? 3 : 18))
}
export function readEnvironment(s: EnvironmentState) {
  const elevation = Math.sin(((s.hour - 6) / 12) * Math.PI)
  const t = Math.max(0, Math.min(1, (elevation + 0.08) / 0.38))
  return Object.freeze({
    hour: s.hour,
    rate: s.rate,
    paused: s.paused,
    weather: s.weather,
    cloud: s.cloud,
    rain: s.rain,
    wetness: s.wetness,
    effects: s.effects,
    daylight: t * t * (3 - 2 * t)
  })
}
export type EnvironmentSnapshot = ReturnType<typeof readEnvironment>
export function environmentTime(hour: number) {
  const minutes = Math.floor(wrap(hour) * 60)
  return `${Math.floor(minutes / 60)
    .toString()
    .padStart(2, '0')}:${(minutes % 60).toString().padStart(2, '0')}`
}
