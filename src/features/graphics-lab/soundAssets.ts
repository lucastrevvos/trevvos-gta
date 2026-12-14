import type { SoundKind } from './soundModel'
// Original procedural PCM, Trevvos contributors, MIT. No recordings/downloads.
export const SOUND_ASSETS = {
  wind: { seconds: 6, channels: 2 },
  birds: { seconds: 6, channels: 1 },
  urban: { seconds: 6, channels: 1 },
  rain: { seconds: 4, channels: 2 },
  night: { seconds: 6, channels: 1 },
  bicycle: { seconds: 2, channels: 1 },
  step0: { seconds: 0.12, channels: 1 },
  step1: { seconds: 0.12, channels: 1 },
  step2: { seconds: 0.12, channels: 1 },
  water: { seconds: 6, channels: 1 }
} as const
export const SOUND_SAMPLE_RATE = 22050
export function synthesizeSound(kind: SoundKind, channel = 0) {
  const length = Math.round(SOUND_ASSETS[kind].seconds * SOUND_SAMPLE_RATE),
    out = new Float32Array(length)
  let seed =
    41013 + channel * 199 + Object.keys(SOUND_ASSETS).indexOf(kind) * 997
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2147483648 - 1
  }
  const noise = new Float32Array(length)
  for (let i = 0; i < length; i++) noise[i] = random()
  let low = 0,
    high = 0,
    damped = 0
  // Warm the circular noise filter for a complete period, avoiding a loop seam.
  for (let i = 0; i < length * 2; i++) {
    const index = i % length,
      t = index / SOUND_SAMPLE_RATE,
      n = noise[index]
    low += (n - low) * 0.045
    high += (n - high) * 0.35
    damped += (low - damped) * 0.06
    if (i < length) continue
    let value = 0
    if (kind === 'wind')
      value = low * (0.7 + 0.25 * Math.sin((2 * Math.PI * t) / 6 + channel))
    else if (kind === 'water')
      value =
        damped *
          (0.4 + 0.6 * (0.5 + 0.5 * Math.cos((2 * Math.PI * t) / 6)) ** 2) +
        low * 0.015
    else if (kind === 'rain')
      value = high * 0.6 + n * 0.16 + (n > 0.996 ? 0.3 : 0)
    else if (kind === 'urban')
      value =
        low * 0.7 +
        (Math.sin(t * Math.PI * 120) + Math.sin(t * Math.PI * 180) * 0.3) *
          0.045 *
          (0.65 + 0.3 * Math.cos((t * Math.PI) / 3))
    else if (kind === 'night')
      value =
        low * 0.12 +
        Math.sin(t * Math.PI * 2800) *
          Math.max(0, Math.sin(t * Math.PI * 4)) ** 12 *
          (0.02 + 0.01 * Math.cos((t * Math.PI) / 3))
    else if (kind === 'birds') {
      for (const start of [0.45, 2.1, 4.75]) {
        const q = t - start
        if (q > 0 && q < 0.28)
          value +=
            Math.sin(
              2 * Math.PI * (2100 * q + 2600 * q * q) +
                Math.sin(q * 90) * 1.6
            ) *
            Math.sin((q / 0.28) * Math.PI) ** 2 *
            0.28
      }
    } else if (kind === 'bicycle') {
      const q = (t + 0.75) % 1
      value =
        high * 0.22 +
        Math.sin(t * Math.PI * 1800) * Math.exp(-q * 65) * 0.08
    } else {
      const variant = Number(kind.at(-1)),
        envelope =
          Math.min(1, t / 0.008) *
          Math.exp(-t * (34 + variant * 3)) *
          Math.min(1, (0.12 - t) / 0.025)
      // Two low-pass stages, no bright noise or resonant/metallic oscillator.
      value = damped * envelope
    }
    out[index] = value
  }
  let mean = 0,
    peak = 0
  for (const value of out) mean += value / length
  const impact = kind.startsWith('step')
  let windowMean = 0
  if (impact)
    for (let i = 0; i < length; i++)
      windowMean += Math.sin((Math.PI * i) / (length - 1)) ** 2 / length
  for (let i = 0; i < length; i++) {
    out[i] -= impact
      ? (mean * Math.sin((Math.PI * i) / (length - 1)) ** 2) / windowMean
      : mean
    peak = Math.max(peak, Math.abs(out[i]))
  }
  const scale = peak ? (impact ? 0.28 : 0.78) / peak : 0
  for (let i = 0; i < length; i++) out[i] *= scale
  return out
}
export function createSoundBuffers(context: BaseAudioContext) {
  const buffers = new Map<SoundKind, AudioBuffer>()
  let bytes = 0
  for (const [name, spec] of Object.entries(SOUND_ASSETS)) {
    const kind = name as SoundKind,
      buffer = context.createBuffer(
        spec.channels,
        Math.round(spec.seconds * SOUND_SAMPLE_RATE),
        SOUND_SAMPLE_RATE
      )
    for (let channel = 0; channel < spec.channels; channel++) {
      const pcm = synthesizeSound(kind, channel)
      buffer.getChannelData(channel).set(pcm)
      bytes += pcm.byteLength
    }
    buffers.set(kind, buffer)
  }
  return { buffers, bytes }
}
