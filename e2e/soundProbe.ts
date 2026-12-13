// Test-only tap of the same final mix sent to the speakers. No microphone,
// screen permission, production diagnostics endpoint or app global is needed.
export interface SoundProbe {
  contexts: AudioContext[]
  tap?: MediaStreamAudioDestinationNode
  analyser?: AnalyserNode
  recorder?: MediaRecorder
  chunks: Blob[]
}
declare global {
  interface Window {
    soundProbe: SoundProbe
  }
}
export function installSoundProbe() {
  const native = window.AudioContext
  const probe: SoundProbe = (window.soundProbe = {
    contexts: [],
    chunks: []
  })
  window.AudioContext = class extends native {
    constructor(options?: AudioContextOptions) {
      super(options)
      probe.contexts.push(this)
    }
    createDynamicsCompressor() {
      const node = super.createDynamicsCompressor(),
        connect = node.connect.bind(node)
      node.connect = ((target: AudioNode) => {
        if (target === this.destination) {
          probe.tap = this.createMediaStreamDestination()
          probe.analyser = this.createAnalyser()
          connect(probe.tap)
          connect(probe.analyser)
        }
        return connect(target)
      }) as typeof node.connect
      return node
    }
  }
}
export function soundRms() {
  const analyser = window.soundProbe.analyser
  if (!analyser || window.soundProbe.contexts[0]?.state !== 'running')
    return 0
  const data = new Float32Array(analyser.fftSize)
  analyser.getFloatTimeDomainData(data)
  return Math.sqrt(
    data.reduce((sum, value) => sum + value * value, 0) / data.length
  )
}
