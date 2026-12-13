import type { Bounds, Point } from './geography'

export const REGION_SIZE = 256
export function regionId(point: Point) {
  return `${Math.floor((point.x + 128) / REGION_SIZE)}:${Math.floor((point.z + 128) / REGION_SIZE)}`
}
export function regionBounds(x: number, z: number): Bounds {
  return {
    minX: x * 256 - 128,
    maxX: x * 256 + 128,
    minZ: z * 256 - 128,
    maxZ: z * 256 + 128
  }
}
export function distanceToRegion(point: Point, bounds: Bounds) {
  return Math.hypot(
    Math.max(bounds.minX - point.x, 0, point.x - bounds.maxX),
    Math.max(bounds.minZ - point.z, 0, point.z - bounds.maxZ)
  )
}
export interface RegionSpec {
  id: string
  bounds: Bounds
  bytes: number
  dependencies: string[]
}
export interface RegionResource {
  bytes: number
  activate: () => void
  dispose: () => void
}
interface Entry {
  spec: RegionSpec
  state: 'loading' | 'staged' | 'ready' | 'error'
  abort: AbortController
  resource?: RegionResource
  ms: number
}
interface Options {
  maxResident: number
  maxBytes: number
  concurrency: number
  prefetch: number
  unload: number
}
const defaults: Options = {
  maxResident: 6,
  maxBytes: 64 * 1024 * 1024,
  concurrency: 2,
  prefetch: 145,
  unload: 210
}

/** Async work never mutates physics. commit() is called only before a fixed-step update.
 * One shared palette lives above region leases. Loaded JSON/geometry are owned by a lease.
 */
export class RegionStreamer {
  private readonly entries = new Map<string, Entry>()
  private readonly catalog: Map<string, RegionSpec>
  private readonly options: Options
  private wanted: RegionSpec[] = []
  private protected = new Set<string>()
  private position: Point = { x: 0, z: 0 }
  private concurrent = 0
  private dead = false
  private changed = false
  private unloaded = 0
  private cancelled = 0
  private peak = 0
  private loads: { id: string; ms: number; bytes: number }[] = []
  constructor(
    specs: RegionSpec[],
    private readonly load: (
      spec: RegionSpec,
      signal: AbortSignal
    ) => Promise<RegionResource>,
    options: Partial<Options> = {}
  ) {
    this.options = { ...defaults, ...options }
    if (
      this.options.maxResident < 1 ||
      this.options.concurrency < 1 ||
      this.options.maxBytes <= 0 ||
      specs.some((s) => !Number.isFinite(s.bytes) || s.bytes < 0)
    )
      throw new Error('Orçamento regional inválido')
    this.catalog = new Map(specs.map((s) => [s.id, s]))
    if (
      this.catalog.size !== specs.length ||
      specs.some((s) => s.dependencies.some((id) => !this.catalog.has(id)))
    )
      throw new Error('Catálogo regional inconsistente')
  }
  private closure(id: string, result = new Set<string>()): Set<string> {
    if (result.has(id)) return result
    if (this.catalog.has(id)) {
      result.add(id)
      for (const dependency of this.catalog.get(id)!.dependencies)
        result.add(dependency)
    }
    return result
  }
  update(position: Point, velocity: Point) {
    if (this.dead) return
    this.position = { ...position }
    this.protected = this.closure(regionId(position))
    // A bicycle gets up to six seconds of lead time; pedestrian policy is unchanged.
    const lead = Math.min(
      6,
      4 + Math.max(0, Math.hypot(velocity.x, velocity.z) - 4.5) * 1.3
    )
    const predicted = {
      x: position.x + velocity.x * lead,
      z: position.z + velocity.z * lead
    }
    const rank = (s: RegionSpec) =>
      this.protected.has(s.id)
        ? -1000
        : Math.min(
            distanceToRegion(position, s.bounds),
            distanceToRegion(predicted, s.bounds)
          )
    const candidates = [...this.catalog.values()]
      .filter((s) => rank(s) <= this.options.prefetch)
      .sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id))
    const ids = new Set<string>()
    for (const spec of candidates) {
      const closure = [...this.closure(spec.id)]
      if (new Set([...ids, ...closure]).size <= this.options.maxResident)
        for (const id of closure) ids.add(id)
    }
    this.wanted = [...ids]
      .map((id) => this.catalog.get(id)!)
      .sort((a, b) => rank(a) - rank(b))
    // Obsolete in-flight results may finish, but can never activate.
    for (const [id, entry] of this.entries)
      if (!ids.has(id) && entry.state !== 'ready') this.remove(id, entry)
    this.pump()
  }
  private remove(id: string, entry: Entry) {
    entry.abort.abort()
    if (entry.state === 'loading') this.cancelled++
    if (entry.resource) {
      entry.resource.dispose()
      this.unloaded++
    }
    this.entries.delete(id)
    this.changed = true
  }
  private bytes() {
    return [...this.entries.values()].reduce(
      (n, e) => n + (e.resource?.bytes ?? e.spec.bytes),
      0
    )
  }
  private pump() {
    if (this.dead) return
    for (const spec of this.wanted) {
      if (
        this.concurrent >= this.options.concurrency ||
        this.entries.size >= this.options.maxResident
      )
        break
      if (
        this.entries.has(spec.id) ||
        this.bytes() + spec.bytes > this.options.maxBytes
      )
        continue
      const entry: Entry = {
        spec,
        state: 'loading',
        abort: new AbortController(),
        ms: 0
      }
      this.entries.set(spec.id, entry)
      this.concurrent++
      this.peak = Math.max(this.peak, this.entries.size)
      const start = performance.now()
      void this.load(spec, entry.abort.signal)
        .then((resource) => {
          if (
            this.dead ||
            entry.abort.signal.aborted ||
            this.entries.get(spec.id) !== entry
          ) {
            resource.dispose()
            return
          }
          if (
            this.bytes() - spec.bytes + resource.bytes >
            this.options.maxBytes
          ) {
            resource.dispose()
            throw new Error('Orçamento de recursos excedido')
          }
          entry.resource = resource
          entry.state = 'staged'
          entry.ms = performance.now() - start
        })
        .catch(() => {
          if (
            this.entries.get(spec.id) === entry &&
            !entry.abort.signal.aborted
          )
            entry.state = 'error'
        })
        .finally(() => {
          this.concurrent--
          this.pump()
        })
    }
  }
  commit() {
    if (this.dead) return false
    const wanted = new Set(this.wanted.map((s) => s.id))
    for (const [id, entry] of this.entries) {
      if (
        !this.protected.has(id) &&
        !wanted.has(id) &&
        distanceToRegion(this.position, entry.spec.bounds) >
          this.options.unload
      )
        this.remove(id, entry)
    }
    // Reclaim hysteresis cache only when a newly wanted lease needs a slot.
    for (const spec of this.wanted)
      if (
        !this.entries.has(spec.id) &&
        this.entries.size >= this.options.maxResident
      ) {
        const victim = [...this.entries]
          .filter(([id]) => !wanted.has(id) && !this.protected.has(id))
          .sort(
            (a, b) =>
              distanceToRegion(this.position, b[1].spec.bounds) -
              distanceToRegion(this.position, a[1].spec.bounds)
          )[0]
        if (victim) this.remove(...victim)
      }
    for (const entry of this.entries.values())
      if (entry.state === 'staged') {
        entry.resource!.activate()
        entry.state = 'ready'
        this.changed = true
        this.loads.push({
          id: entry.spec.id,
          ms: entry.ms,
          bytes: entry.resource!.bytes
        })
        if (this.loads.length > 32) this.loads.shift()
      }
    this.pump()
    const result = this.changed
    this.changed = false
    return result
  }
  ready(id: string) {
    return (
      this.catalog.has(id) &&
      [...this.closure(id)].every(
        (key) => this.entries.get(key)?.state === 'ready'
      )
    )
  }
  retry() {
    for (const [id, entry] of this.entries)
      if (entry.state === 'error') this.entries.delete(id)
    this.pump()
  }
  snapshot() {
    const states = [...this.entries].map(([id, e]) => ({
      id,
      state: e.state,
      ms: e.ms
    }))
    return {
      states,
      resident: states.filter((e) => e.state === 'ready').length,
      pending: states.filter(
        (e) => e.state === 'loading' || e.state === 'staged'
      ).length,
      failed: states.filter((e) => e.state === 'error').length,
      unloaded: this.unloaded,
      cancelled: this.cancelled,
      peak: this.peak,
      bytes: this.bytes(),
      loads: [...this.loads],
      maxResident: this.options.maxResident
    }
  }
  dispose() {
    if (this.dead) return
    this.dead = true
    for (const [id, entry] of this.entries) this.remove(id, entry)
    this.wanted = []
  }
}
export type StreamingSnapshot = ReturnType<RegionStreamer['snapshot']>
