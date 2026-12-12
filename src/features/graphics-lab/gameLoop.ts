export interface FrameMetrics {
  fps: number
  frameMs: number
  p95Ms: number
  cpuRenderMs: number
}
export function createGameLoop(
  update: (delta: number) => void,
  render: () => void,
  publish: (metrics: FrameMetrics) => void,
  onError: () => void = () => {}
) {
  let frame: number | undefined,
    previous = 0,
    published = 0,
    disposed = false,
    running = false
  const intervals: number[] = []
  function tick(now: number) {
    frame = undefined
    if (disposed || !running || document.hidden) return
    const dt = previous ? (now - previous) / 1000 : 0
    previous = now
    if (dt > 0) {
      intervals.push(dt * 1000)
      if (intervals.length > 120) intervals.shift()
    }
    let cpuRenderMs: number
    try {
      // The controller owns bounded catch-up/suspension handling. Passing the
      // elapsed interval preserves walking speed at 10 FPS instead of slowing time.
      update(Math.max(0, dt))
      const start = performance.now()
      render()
      cpuRenderMs = performance.now() - start
    } catch {
      pause()
      onError()
      return
    }
    if (now - published > 250 && intervals.length) {
      const sorted = intervals.slice().sort((a, b) => a - b),
        mean = intervals.reduce((a, b) => a + b, 0) / intervals.length
      publish({
        fps: 1000 / mean,
        frameMs: mean,
        p95Ms:
          sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))],
        cpuRenderMs
      })
      published = now
    }
    if (running && !disposed) frame = requestAnimationFrame(tick)
  }
  function pause() {
    running = false
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = undefined
    previous = 0
  }
  function resume() {
    if (!disposed && !document.hidden && frame === undefined) {
      running = true
      previous = 0
      intervals.length = 0
      frame = requestAnimationFrame(tick)
    }
  }
  function visibility() {
    if (document.hidden) pause()
    else resume()
  }
  window.addEventListener('blur', pause)
  window.addEventListener('focus', resume)
  document.addEventListener('visibilitychange', visibility)
  resume()
  return {
    pause,
    resume,
    resetMetrics() {
      intervals.length = 0
      previous = 0
    },
    dispose() {
      if (disposed) return
      disposed = true
      pause()
      window.removeEventListener('blur', pause)
      window.removeEventListener('focus', resume)
      document.removeEventListener('visibilitychange', visibility)
    }
  }
}
