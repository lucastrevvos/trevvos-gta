// Local auditory rules only: no Web Audio, React, Three or wall clock.
import type { EnvironmentSnapshot } from './environment'
export type SoundArea =
  'plaza' | 'figueira' | 'customs' | 'market' | 'coast'
export type SoundKind =
  | 'wind'
  | 'birds'
  | 'urban'
  | 'rain'
  | 'night'
  | 'bicycle'
  | 'step0'
  | 'step1'
  | 'step2'
  | 'water'
export interface SoundAnchor {
  id: string
  area: SoundArea
  x: number
  y: number
  z: number
}
export interface SoundSettings {
  enabled: boolean
  muted: boolean
  master: number
  ambient: number
  motion: number
}
export const SOUND_LIMITS = { loops: 7, impacts: 2, total: 9 } as const
export function audioSettings(
  input: Partial<SoundSettings> = {}
): SoundSettings {
  const bounded = (value: number | undefined, fallback: number) =>
    Number.isFinite(value) ? Math.max(0, Math.min(1, value!)) : fallback
  return {
    enabled: input.enabled ?? false,
    muted: input.muted ?? false,
    master: bounded(input.master, 0.45),
    ambient: bounded(input.ambient, 0.65),
    motion: bounded(input.motion, 0.6)
  }
}
export interface SoundFrame {
  player: {
    x: number
    y: number
    z: number
    speed: number
    distance: number
    grounded: boolean
    animation: 'idle' | 'walk' | 'run'
  }
  mode: 'foot' | 'bicycle' | 'car'
  environment: Pick<EnvironmentSnapshot, 'daylight' | 'cloud' | 'rain'>
  listener: { x: number; y: number; z: number }
  anchors: readonly SoundAnchor[]
}
const COAST_SOUND = {
  place: 'coast/resident',
  name: 'Orla norte',
  radius: 120,
  sound: 'water' as SoundKind,
  gain: 0.13,
  rate: 1
}
export const SOUND_AREAS = {
  plaza: {
    place: 'way/130549883',
    name: 'Praça XV',
    radius: 90,
    sound: 'birds' as SoundKind,
    gain: 0.1,
    rate: 0.92
  },
  figueira: {
    place: 'node/5711754286',
    name: 'Velha Figueira',
    radius: 28,
    sound: 'birds' as SoundKind,
    gain: 0.2,
    rate: 1.08
  },
  customs: {
    place: 'way/156314044',
    name: 'Alfândega',
    radius: 90,
    sound: 'urban' as SoundKind,
    gain: 0.14,
    rate: 0.82
  },
  market: {
    place: 'relation/2995576',
    name: 'Mercado Público',
    radius: 100,
    sound: 'urban' as SoundKind,
    gain: 0.19,
    rate: 1.22
  }
} as const
export function loadedSoundAnchors(
  places: readonly { id: string; point: { x: number; z: number } }[],
  height: (x: number, z: number) => number
): SoundAnchor[] {
  return (
    Object.entries(SOUND_AREAS) as [
      keyof typeof SOUND_AREAS,
      (typeof SOUND_AREAS)[keyof typeof SOUND_AREAS]
    ][]
  ).flatMap(([area, spec]) => {
    const place = places.find((p) => p.id === spec.place)
    return place
      ? [
          {
            id: spec.place,
            area,
            ...place.point,
            y:
              height(place.point.x, place.point.z) +
              (spec.sound === 'birds' ? 3 : 2)
          }
        ]
      : []
  })
}
export function attenuation(distance: number, radius = 80) {
  if (!Number.isFinite(distance) || distance >= radius) return 0
  const fade = Math.max(
    0,
    Math.min(1, (radius - distance) / (radius * 0.2))
  )
  return Math.min(1, 8 / (8 + Math.max(0, distance - 8) * 1.2)) * fade
}
export function createSoundModel() {
  return {
    distance: null as number | null,
    mode: 'foot' as 'foot' | 'bicycle' | 'car',
    remainder: 0,
    stepIndex: 0
  }
}
export function soundPlan(
  s: ReturnType<typeof createSoundModel>,
  f: SoundFrame,
  dt: number,
  active: boolean
) {
  const e = f.environment,
    day = e.daylight,
    rain = e.rain
  const layers = {
    wind: 0.08 + e.cloud * 0.03 + rain * 0.05,
    urban: (0.025 + day * 0.045) * (1 - rain * 0.3),
    rain: rain * 0.24,
    night: (1 - day) * (1 - rain * 0.7) * 0.07,
    bicycle:
      f.mode === 'bicycle' && f.player.grounded
        ? Math.min(1, f.player.speed / 6) * 0.22
        : 0
  }
  const locals = f.anchors
    .map((anchor) => {
      const spec =
          anchor.area === 'coast' ? COAST_SOUND : SOUND_AREAS[anchor.area],
        distance = Math.hypot(
          f.listener.x - anchor.x,
          f.listener.y - anchor.y,
          f.listener.z - anchor.z
        )
      const gain =
        spec.gain *
        attenuation(distance, spec.radius) *
        (spec.sound === 'water'
          ? 0.8 + rain * 0.2
          : spec.sound === 'birds'
            ? day * (1 - rain * 0.95)
            : (0.45 + day * 0.55) * (1 - rain * 0.35))
      return { ...anchor, sound: spec.sound, gain, rate: spec.rate }
    })
    .filter((p) => p.gain > 0.001)
    .sort((a, b) => b.gain - a.gain)
    .slice(0, 2)
  const steps: { kind: SoundKind; gain: number; rate: number }[] = []
  const distance = s.distance === null ? 0 : f.player.distance - s.distance
  if (
    active &&
    dt > 0 &&
    dt <= 0.25 &&
    s.distance !== null &&
    s.mode === f.mode &&
    f.mode === 'foot' &&
    f.player.grounded &&
    f.player.speed > 0.08 &&
    distance > 0 &&
    distance < 3
  ) {
    s.remainder += distance
    // Two impacts per existing 3 m run cycle; walk stride is about 1.315 m.
    const spacing = f.player.animation === 'run' ? 1.5 : 0.66
    const count = Math.min(2, Math.floor(s.remainder / spacing))
    s.remainder %= spacing
    for (let i = 0; i < count; i++) {
      const variant = s.stepIndex++ % 3
      steps.push({
        kind: `step${variant}` as SoundKind,
        gain: f.player.animation === 'run' ? 0.5 : 0.44,
        rate: [0.97, 1.03, 1][variant]
      })
    }
  } else s.remainder = 0
  s.distance = f.player.distance
  s.mode = f.mode
  if (!active) {
    for (const key of Object.keys(layers) as (keyof typeof layers)[])
      layers[key] = 0
    locals.length = 0
  }
  return {
    layers,
    locals,
    steps,
    area: locals[0]
      ? (locals[0].area === 'coast'
          ? COAST_SOUND
          : SOUND_AREAS[locals[0].area]
        ).name
      : 'Centro Histórico'
  }
}
