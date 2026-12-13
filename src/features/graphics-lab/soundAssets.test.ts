import { expect, test } from 'vitest'
import { synthesizeSound } from './soundAssets'

test('foot impacts are quiet, damped and have little high-frequency energy, without claiming perceptual quality', () => {
  for (const kind of ['step0', 'step1', 'step2'] as const) {
    const pcm = synthesizeSound(kind)
    let energy = 0,
      difference = 0,
      peak = 0
    pcm.forEach((v, i) => {
      energy += v * v
      peak = Math.max(peak, Math.abs(v))
      if (i) difference += (v - pcm[i - 1]) ** 2
    })
    expect(peak).toBeLessThanOrEqual(0.281)
    expect(peak).toBeGreaterThan(0.2)
    expect(difference / energy).toBeLessThan(0.02)
    expect(Math.abs(pcm[0])).toBeLessThan(0.001)
    expect(Math.abs(pcm[pcm.length - 1])).toBeLessThan(0.001)
  }
})
