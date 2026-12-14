import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSoundscape } from './soundscape'
import type { SoundFrame } from './soundModel'

class Param {
  value = 0
  cancelAndHoldAtTime() {}
  setTargetAtTime(value: number) {
    this.value = value
  }
}
class Node {
  gain = new Param()
  playbackRate = new Param()
  threshold = new Param()
  knee = new Param()
  ratio = new Param()
  attack = new Param()
  release = new Param()
  positionX = new Param()
  positionY = new Param()
  positionZ = new Param()
  buffer: unknown
  loop = false
  onended: (() => void) | null = null
  disconnected = false
  stopped = false
  connect() {}
  disconnect() {
    this.disconnected = true
  }
  start() {}
  stop() {
    this.stopped = true
  }
  end() {
    this.onended?.()
  }
}
function fakeContext() {
  const nodes: Node[] = [],
    sources: Node[] = []
  const node = () => {
    const n = new Node()
    nodes.push(n)
    return n
  }
  const context = {
    currentTime: 0,
    state: 'suspended',
    destination: node(),
    listener: {
      ...new Node(),
      forwardX: new Param(),
      forwardY: new Param(),
      forwardZ: new Param(),
      upX: new Param(),
      upY: new Param(),
      upZ: new Param()
    },
    resume: vi.fn(async () => {
      context.state = 'running'
    }),
    suspend: vi.fn(async () => {
      context.state = 'suspended'
    }),
    close: vi.fn(async () => {
      context.state = 'closed'
    }),
    createGain: node,
    createDynamicsCompressor: node,
    createPanner: node,
    createBufferSource: () => {
      const n = node()
      sources.push(n)
      return n
    },
    createBuffer: vi.fn((channels: number, length: number) => {
      const data = Array.from(
        { length: channels },
        () => new Float32Array(length)
      )
      return { getChannelData: (channel: number) => data[channel] }
    })
  }
  return {
    context,
    nodes,
    sources,
    factory: () => context as unknown as AudioContext
  }
}
const frame: Omit<SoundFrame, 'anchors'> = {
  player: {
    x: 0,
    y: 0,
    z: 0,
    speed: 1.5,
    distance: 0,
    grounded: true,
    animation: 'walk'
  },
  listener: { x: 0, y: 3, z: 5 },
  mode: 'foot',
  environment: { daylight: 1, cloud: 0, rain: 0 }
}
const forward = { x: 0, y: 0, z: -1 }
const cleanups: (() => void)[] = []
afterEach(() => {
  cleanups.splice(0).forEach((fn) => fn())
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
describe('Web Audio session lifecycle', () => {
  it('allocates only after opt-in, reuses buffers and obeys source budget across streaming retirement', async () => {
    const fake = fakeContext(),
      factory = vi.fn(fake.factory)
    let loaded = true
    const sound = createSoundscape({
      context: factory,
      changed: () => {},
      anchors: () =>
        loaded
          ? [
              { id: 'a', area: 'plaza', x: 0, y: 2, z: 0 },
              { id: 'b', area: 'figueira', x: 1, y: 2, z: 0 },
              { id: 'c', area: 'market', x: 2, y: 2, z: 0 }
            ]
          : []
    })
    cleanups.push(sound.dispose)
    expect(factory).not.toHaveBeenCalled()
    await sound.configure({ enabled: true })
    for (let i = 0; i < 30; i++)
      sound.update(
        { ...frame, player: { ...frame.player, distance: i * 0.4 } },
        forward,
        0.06
      )
    expect(sound.snapshot().allocatedVoices).toBeLessThanOrEqual(9)
    expect(sound.snapshot().impacts).toBe(2)
    expect(sound.snapshot().bufferBytes).toBeGreaterThan(3_000_000)
    loaded = false
    sound.update(frame, forward, 0.25)
    expect(fake.sources.filter((s) => s.stopped)).toHaveLength(2)
    fake.sources.filter((s) => s.stopped).forEach((s) => s.end())
    expect(sound.snapshot().allocatedVoices).toBe(7)
    loaded = true
    sound.update(frame, forward, 0.25)
    expect(sound.snapshot().allocatedVoices).toBe(9)
    expect(fake.context.listener.positionY.value).toBe(3)
    await sound.configure({
      muted: true,
      master: 0.2,
      ambient: 0.4,
      motion: 0.3
    })
    await sound.configure({ muted: false })
    expect(fake.nodes[1].gain.value).toBe(0.2)
    expect(fake.nodes[2].gain.value).toBe(0.4)
    expect(fake.nodes[3].gain.value).toBe(0.3)
    expect(factory).toHaveBeenCalledTimes(1)
    expect(fake.context.createBuffer).toHaveBeenCalledTimes(10)
    sound.dispose()
    sound.dispose()
    expect(fake.context.close).toHaveBeenCalledTimes(1)
    expect(fake.nodes.slice(1).every((n) => n.disconnected)).toBe(true)
  })
  it('suspends on focus loss and mute; releases listeners and pending resume on disposal', async () => {
    vi.useFakeTimers()
    const fake = fakeContext(),
      sound = createSoundscape({
        context: fake.factory,
        changed: () => {},
        anchors: () => []
      })
    cleanups.push(sound.dispose)
    await sound.configure({ enabled: true })
    window.dispatchEvent(new Event('blur'))
    await vi.advanceTimersByTimeAsync(130)
    expect(fake.context.suspend).toHaveBeenCalledTimes(1)
    window.dispatchEvent(new Event('focus'))
    await Promise.resolve()
    expect(fake.context.resume).toHaveBeenCalledTimes(2)
    await sound.configure({ muted: true })
    await vi.advanceTimersByTimeAsync(130)
    expect(sound.snapshot().voices).toBe(0)
    sound.dispose()
    window.dispatchEvent(new Event('focus'))
    expect(fake.context.resume).toHaveBeenCalledTimes(2)
    const second = fakeContext()
    let finish!: () => void
    second.context.resume.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve
        })
    )
    const pending = createSoundscape({
      context: second.factory,
      changed: () => {},
      anchors: () => []
    })
    const operation = pending.configure({ enabled: true })
    pending.dispose()
    finish()
    await operation
    expect(vi.getTimerCount()).toBe(0)
    expect(second.context.createBuffer).not.toHaveBeenCalled()
  })
  it('contains update failures and permits retry after context construction errors', async () => {
    const fake = fakeContext(),
      factory = vi.fn(fake.factory).mockImplementationOnce(() => {
        throw new Error('unavailable')
      })
    const sound = createSoundscape({
      context: factory,
      changed: () => {},
      anchors: () => {
        throw new Error('retired region')
      }
    })
    cleanups.push(sound.dispose)
    await sound.configure({ enabled: true })
    expect(sound.snapshot().status).toBe('error')
    await sound.configure({ enabled: true })
    expect(sound.snapshot().status).toBe('running')
    expect(() => sound.update(frame, forward, 0.1)).not.toThrow()
    expect(sound.snapshot().status).toBe('error')
  })
})
