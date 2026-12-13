import { describe, expect, it } from 'vitest'
import {
  RegionStreamer,
  regionId,
  regionBounds,
  type RegionSpec
} from './streaming'

const specs: RegionSpec[] = Array.from({ length: 7 }, (_, i) => ({
  id: `${i - 3}:0`,
  bounds: regionBounds(i - 3, 0),
  bytes: 100,
  dependencies: []
}))
const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve()
}
describe('regional streaming contracts (TDD)', () => {
  it('higher effective speed prefetches farther ahead without increasing residency', async () => {
    const requests: string[] = []
    const manager = new RegionStreamer(
      specs,
      async (spec) => {
        requests.push(spec.id)
        return { bytes: 100, activate() {}, dispose() {} }
      },
      { prefetch: 105, maxResident: 3 }
    )
    manager.update({ x: 0, z: 0 }, { x: 6, z: 0 })
    await flush()
    manager.commit()
    expect(requests).toEqual(['0:0', '1:0'])
    expect(manager.snapshot().peak).toBeLessThanOrEqual(3)
    manager.dispose()
  })
  it('velocity prioritizes forward neighbors and obsolete work is aborted before activation', async () => {
    const requested: string[] = [],
      signals: AbortSignal[] = [],
      releases: (() => void)[] = []
    let staleDisposed = 0,
      activated = 0
    const manager = new RegionStreamer(
      specs,
      (spec, signal) => {
        requested.push(spec.id)
        signals.push(signal)
        return new Promise((resolve) =>
          releases.push(() =>
            resolve({
              bytes: 100,
              activate() {
                activated++
              },
              dispose() {
                staleDisposed++
              }
            })
          )
        )
      },
      { concurrency: 2, maxResident: 3, prefetch: 145 }
    )
    manager.update({ x: 0, z: 0 }, { x: 4.5, z: 0 })
    expect(requested).toEqual(['0:0', '1:0'])
    manager.update({ x: -640, z: 0 }, { x: 0, z: 0 })
    expect(signals.every((s) => s.aborted)).toBe(true)
    releases[0]()
    releases[1]()
    await flush()
    manager.commit()
    expect(staleDisposed).toBe(2)
    expect(activated).toBe(0)
    expect(manager.snapshot().cancelled).toBe(2)
    manager.dispose()
  })
  it('repeated exploration stabilizes retained leases and rejects over-budget resources', async () => {
    let live = 0,
      disposed = 0
    const manager = new RegionStreamer(
      specs,
      async () => ({
        bytes: 100,
        activate() {
          live++
        },
        dispose() {
          live--
          disposed++
        }
      }),
      { maxResident: 2, maxBytes: 200, prefetch: 0, unload: 140 }
    )
    for (let i = 0; i < 20; i++) {
      manager.update({ x: i % 2 ? 640 : -640, z: 0 }, { x: 0, z: 0 })
      manager.commit()
      await flush()
      manager.commit()
      expect(live).toBeLessThanOrEqual(2)
      expect(manager.snapshot().bytes).toBeLessThanOrEqual(200)
    }
    expect(disposed).toBeGreaterThan(15)
    manager.dispose()
    expect(live).toBe(0)
    let released = 0
    const bounded = new RegionStreamer(
      specs,
      async () => ({
        bytes: 201,
        activate() {
          throw new Error('must not activate')
        },
        dispose() {
          released++
        }
      }),
      { maxBytes: 200, prefetch: 0 }
    )
    bounded.update({ x: 0, z: 0 }, { x: 0, z: 0 })
    await flush()
    bounded.commit()
    expect(released).toBe(1)
    expect(bounded.snapshot().failed).toBe(1)
    expect(bounded.ready('0:0')).toBe(false)
    bounded.dispose()
  })
  it('uses half-open canonical 256m cells with inclusive shared edges', () => {
    expect(regionId({ x: -128, z: 127.999 })).toBe('0:0')
    expect(regionId({ x: -128.001, z: 128 })).toBe('-1:1')
    expect(regionBounds(-1, 0).maxX).toBe(regionBounds(0, 0).minX)
  })
  it('bounds concurrency, stages atomic activation, protects support and unloads distant regions', async () => {
    const releases: string[] = [],
      active = new Set<string>()
    let concurrent = 0,
      peak = 0
    const manager = new RegionStreamer(
      specs,
      async (spec) => {
        peak = Math.max(peak, ++concurrent)
        await Promise.resolve()
        concurrent--
        return {
          bytes: 100,
          activate: () => active.add(spec.id),
          dispose: () => {
            active.delete(spec.id)
            releases.push(spec.id)
          }
        }
      },
      {
        maxResident: 3,
        maxBytes: 300,
        concurrency: 2,
        prefetch: 100,
        unload: 150
      }
    )
    manager.update({ x: 0, z: 0 }, { x: 0, z: 0 })
    await flush()
    expect(active.size).toBe(0)
    manager.commit()
    expect(manager.ready('0:0')).toBe(true)
    manager.update({ x: 510, z: 0 }, { x: 4.5, z: 0 })
    await flush()
    manager.commit()
    expect(peak).toBeLessThanOrEqual(2)
    expect(manager.snapshot().resident).toBeLessThanOrEqual(3)
    expect(releases).toContain('0:0')
    expect(manager.ready('2:0')).toBe(true)
    manager.dispose()
    expect(active.size).toBe(0)
  })
  it('cancels obsolete work and disposes late completions without resurrection', async () => {
    let complete!: (value: {
      bytes: number
      activate: () => void
      dispose: () => void
    }) => void
    let activated = 0,
      disposed = 0
    const manager = new RegionStreamer(
      specs,
      () =>
        new Promise((resolve) => {
          complete = resolve
        }),
      { maxResident: 1, concurrency: 1, prefetch: 0 }
    )
    manager.update({ x: 0, z: 0 }, { x: 0, z: 0 })
    manager.dispose()
    complete({
      bytes: 100,
      activate: () => activated++,
      dispose: () => disposed++
    })
    await flush()
    manager.commit()
    expect(activated).toBe(0)
    expect(disposed).toBe(1)
  })
  it('keeps failed regions unavailable and supports explicit retry without reload', async () => {
    let attempts = 0
    const manager = new RegionStreamer(
      specs,
      async () => {
        if (++attempts === 1) throw new Error('offline')
        return { bytes: 100, activate() {}, dispose() {} }
      },
      { prefetch: 0 }
    )
    manager.update({ x: 0, z: 0 }, { x: 0, z: 0 })
    await flush()
    manager.commit()
    expect(manager.ready('0:0')).toBe(false)
    expect(manager.snapshot().failed).toBe(1)
    manager.retry()
    await flush()
    manager.commit()
    expect(manager.ready('0:0')).toBe(true)
    manager.dispose()
  })
  it('requires cross-border owners before declaring a region traversable', async () => {
    const dependency = { ...specs[3], dependencies: ['1:0'] }
    let complete!: (value: {
      bytes: number
      activate: () => void
      dispose: () => void
    }) => void
    const manager = new RegionStreamer(
      [dependency, specs[4]],
      async (spec) =>
        spec.id === '1:0'
          ? new Promise((resolve) => {
              complete = resolve
            })
          : { bytes: 100, activate() {}, dispose() {} },
      { prefetch: 0 }
    )
    manager.update({ x: 0, z: 0 }, { x: 0, z: 0 })
    await flush()
    manager.commit()
    expect(manager.ready('0:0')).toBe(false)
    complete({ bytes: 100, activate() {}, dispose() {} })
    await flush()
    manager.commit()
    expect(manager.ready('0:0')).toBe(true)
    manager.dispose()
  })
})
