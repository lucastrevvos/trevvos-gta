import { createSoundBuffers } from './soundAssets'
import {
  audioSettings,
  createSoundModel,
  soundPlan,
  type SoundAnchor,
  type SoundFrame,
  type SoundKind,
  type SoundSettings
} from './soundModel'

interface Voice {
  source: AudioBufferSourceNode | null
  gain: GainNode
  pan?: PannerNode
  id: string
  retiring: boolean
}
export interface SoundSnapshot extends SoundSettings {
  status:
    'off' | 'starting' | 'running' | 'suspended' | 'unavailable' | 'error'
  voices: number
  allocatedVoices: number
  nodes: number
  bufferBytes: number
  impacts: number
  area: string
  cpuMs: number
  initMs: number
}
export function createSoundscape(options: {
  anchors: () => readonly SoundAnchor[]
  changed: () => void
  context?: () => AudioContext
}) {
  let settings = audioSettings(),
    context: AudioContext | undefined,
    graph: ReturnType<typeof createGraph> | undefined
  let status: SoundSnapshot['status'] = 'off',
    disposed = false,
    focused = !document.hidden,
    pending: Promise<void> | undefined
  let suspendTimer: ReturnType<typeof setTimeout> | undefined,
    elapsed = 0,
    anchorsElapsed = 1,
    anchors: readonly SoundAnchor[] = []
  let cpuMs = 0,
    initMs = 0,
    impacts = 0,
    area = 'Centro Histórico'
  const model = createSoundModel()
  const active = () =>
    settings.enabled && !settings.muted && focused && !disposed
  function changed() {
    if (!disposed) options.changed()
  }
  function quiet() {
    if (disposed) return
    if (suspendTimer) clearTimeout(suspendTimer)
    try {
      graph?.levels(0, settings)
      graph?.stopImpacts()
    } catch {
      failed()
      return
    }
    if (context && context.state !== 'closed') {
      const current = context
      suspendTimer = setTimeout(() => {
        void current
          .suspend()
          .then(changed)
          .catch(() => {
            status = 'error'
            changed()
          })
      }, 120)
    }
  }
  function failed() {
    status = 'error'
    graph?.dispose()
    graph = undefined
    if (context) void context.close().catch(() => {})
    context = undefined
    changed()
  }
  function wake() {
    if (pending) return pending
    if (suspendTimer) clearTimeout(suspendTimer)
    const operation = (async () => {
      try {
        if (!context) {
          if (!options.context && typeof AudioContext === 'undefined') {
            status = 'unavailable'
            return
          }
          context =
            options.context?.() ??
            new AudioContext({ latencyHint: 'interactive' })
        }
        status = 'starting'
        changed()
        await context.resume()
        if (disposed) return
        if (!active()) {
          quiet()
          return
        }
        if (!graph) {
          const started = performance.now()
          graph = createGraph(context)
          initMs = performance.now() - started
        }
        status = context.state === 'running' ? 'running' : 'suspended'
        graph.levels(settings.master, settings)
      } catch {
        failed()
      } finally {
        changed()
      }
    })()
    pending = operation.finally(() => {
      pending = undefined
    })
    return pending
  }
  async function configure(command: Partial<SoundSettings>) {
    if (disposed) return
    settings = audioSettings({ ...settings, ...command })
    changed()
    if (active()) await wake()
    else quiet()
  }
  function blur() {
    focused = false
    model.distance = null
    quiet()
    changed()
  }
  function focus() {
    focused = !document.hidden
    model.distance = null
    if (active()) void wake()
  }
  function visibility() {
    if (document.hidden) blur()
    else focus()
  }
  window.addEventListener('blur', blur)
  window.addEventListener('focus', focus)
  document.addEventListener('visibilitychange', visibility)
  return {
    configure,
    snapshot(): SoundSnapshot {
      const running = context?.state === 'running',
        counts = graph?.counts()
      return {
        ...settings,
        status: !settings.enabled
          ? 'off'
          : running && active()
            ? 'running'
            : status === 'error' ||
                status === 'unavailable' ||
                status === 'starting'
              ? status
              : 'suspended',
        voices: running ? (counts?.voices ?? 0) : 0,
        allocatedVoices: counts?.voices ?? 0,
        nodes: counts?.nodes ?? 0,
        bufferBytes: counts?.bytes ?? 0,
        impacts,
        area,
        cpuMs,
        initMs
      }
    },
    update(
      frame: Omit<SoundFrame, 'anchors'>,
      forward: { x: number; y: number; z: number },
      dt: number
    ) {
      const started = performance.now()
      if (disposed) return
      if (
        !active() ||
        context?.state !== 'running' ||
        !graph ||
        dt > 0.25 ||
        dt < 0 ||
        !Number.isFinite(dt)
      ) {
        model.distance = frame.player.distance
        model.remainder = 0
        model.mode = frame.mode
        cpuMs = 0
        return
      }
      elapsed += dt
      anchorsElapsed += dt
      if (elapsed < 0.05) return
      try {
        if (anchorsElapsed >= 0.25) {
          anchors = options.anchors()
          anchorsElapsed = 0
        }
        const plan = soundPlan(
          model,
          { ...frame, anchors },
          Math.min(elapsed, 0.25),
          true
        )
        elapsed = 0
        area = plan.area
        impacts += graph.update(frame, forward, plan)
      } catch {
        failed()
      }
      cpuMs = performance.now() - started
    },
    dispose() {
      if (disposed) return
      disposed = true
      if (suspendTimer) clearTimeout(suspendTimer)
      window.removeEventListener('blur', blur)
      window.removeEventListener('focus', focus)
      document.removeEventListener('visibilitychange', visibility)
      graph?.dispose()
      graph = undefined
      if (context && context.state !== 'closed')
        void context.close().catch(() => {})
    }
  }
}

function createGraph(context: AudioContext) {
  const { buffers, bytes } = createSoundBuffers(context),
    nodes = new Set<AudioNode>(),
    sources = new Set<AudioBufferSourceNode>()
  const targets = new WeakMap<AudioParam, number>()
  const own = <T extends AudioNode>(node: T): T => {
    nodes.add(node)
    return node
  }
  function tune(param: AudioParam, target: number, seconds = 0.15) {
    if (targets.get(param) === target) return
    targets.set(param, target)
    param.cancelAndHoldAtTime(context.currentTime)
    param.setTargetAtTime(target, context.currentTime, seconds)
  }
  const master = own(context.createGain()),
    ambient = own(context.createGain()),
    motion = own(context.createGain()),
    limiter = own(context.createDynamicsCompressor())
  master.gain.value = 0
  limiter.threshold.value = -14
  limiter.knee.value = 8
  limiter.ratio.value = 6
  limiter.attack.value = 0.005
  limiter.release.value = 0.2
  ambient.connect(master)
  motion.connect(master)
  master.connect(limiter)
  limiter.connect(context.destination)
  function voice(bus: GainNode, spatial: boolean): Voice {
    const gain = own(context.createGain())
    gain.gain.value = 0
    gain.connect(bus)
    let pan: PannerNode | undefined
    if (spatial) {
      pan = own(context.createPanner())
      pan.panningModel = 'equalpower'
      pan.distanceModel = 'inverse'
      pan.refDistance = 8
      pan.maxDistance = 100
      pan.rolloffFactor = 0
      pan.connect(gain)
    }
    return { gain, pan, source: null, id: '', retiring: false }
  }
  function play(v: Voice, kind: SoundKind, loop: boolean, rate = 1) {
    const source = own(context.createBufferSource())
    source.buffer = buffers.get(kind) ?? null
    source.loop = loop
    source.playbackRate.value = rate
    source.connect(v.pan ?? v.gain)
    sources.add(source)
    v.source = source
    v.retiring = false
    source.onended = () => {
      source.disconnect()
      nodes.delete(source)
      sources.delete(source)
      if (v.source === source) {
        v.source = null
        v.id = ''
        v.retiring = false
      }
    }
    source.start()
  }
  function point(pan: PannerNode, p: { x: number; y: number; z: number }) {
    tune(pan.positionX, p.x, 0.025)
    tune(pan.positionY, p.y, 0.025)
    tune(pan.positionZ, p.z, 0.025)
  }
  const globals = {
    wind: voice(ambient, false),
    urban: voice(ambient, false),
    rain: voice(ambient, false),
    night: voice(ambient, false),
    bicycle: voice(motion, true)
  }
  for (const [kind, v] of Object.entries(globals))
    play(v, kind as SoundKind, true)
  const locals = [voice(ambient, true), voice(ambient, true)],
    shots = [voice(motion, true), voice(motion, true)]
  let disposed = false
  return {
    counts: () => ({ voices: sources.size, nodes: nodes.size, bytes }),
    stopImpacts() {
      for (const voice of shots) voice.source?.stop()
    },
    levels(value: number, settings: SoundSettings) {
      tune(master.gain, value, 0.025)
      tune(ambient.gain, settings.ambient)
      tune(motion.gain, settings.motion)
    },
    update(
      frame: Omit<SoundFrame, 'anchors'>,
      forward: { x: number; y: number; z: number },
      plan: ReturnType<typeof soundPlan>
    ) {
      const listener = context.listener
      tune(listener.positionX, frame.listener.x, 0.025)
      tune(listener.positionY, frame.listener.y, 0.025)
      tune(listener.positionZ, frame.listener.z, 0.025)
      tune(listener.forwardX, forward.x, 0.025)
      tune(listener.forwardY, forward.y, 0.025)
      tune(listener.forwardZ, forward.z, 0.025)
      tune(listener.upX, 0)
      tune(listener.upY, 1)
      tune(listener.upZ, 0)
      for (const [kind, v] of Object.entries(globals))
        tune(
          v.gain.gain,
          plan.layers[kind as keyof typeof plan.layers],
          0.3
        )
      point(globals.bicycle.pan!, frame.player)
      tune(
        globals.bicycle.source!.playbackRate,
        Math.max(0.1, Math.min(2, frame.player.speed / 3))
      )
      // Keep slots stable when the two nearest anchors exchange priority.
      const assigned = locals.map((v) =>
        plan.locals.find((target) => target.id === v.id)
      )
      const remaining = plan.locals.filter(
        (target) => !assigned.includes(target)
      )
      for (let i = 0; i < locals.length; i++) {
        const v = locals[i],
          target = assigned[i] ?? remaining.shift()
        if (v.source && (!target || v.id !== target.id)) {
          tune(v.gain.gain, 0, 0.02)
          if (!v.retiring) {
            v.retiring = true
            v.source.stop(context.currentTime + 0.12)
          }
        } else if (target && !v.retiring) {
          if (!v.source) {
            play(v, target.sound, true, target.rate)
            v.id = target.id
          }
          point(v.pan!, target)
          tune(v.gain.gain, target.gain, 0.25)
        }
      }
      let played = 0
      for (const step of plan.steps) {
        const v = shots.find((slot) => !slot.source)
        if (!v) continue
        point(v.pan!, frame.player)
        v.gain.gain.value = step.gain
        play(v, step.kind, false, step.rate)
        played++
      }
      return played
    },
    dispose() {
      if (disposed) return
      disposed = true
      for (const source of sources) {
        source.onended = null
        try {
          source.stop()
        } catch {
          /* already ended */
        }
      }
      for (const node of nodes) node.disconnect()
      sources.clear()
      nodes.clear()
      buffers.clear()
    }
  }
}
