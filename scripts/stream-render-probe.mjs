// Observational Vite-only renderer probe. No writes to player, input, camera or clock.
export function installStreamProbe() {
  const p = (globalThis.__streamProbe = {
    cpu: [],
    gpu: [],
    frames: [],
    longTasks: [],
    trace: [],
    disjoint: 0,
    previous: 0
  })
  if (
    globalThis.PerformanceObserver?.supportedEntryTypes.includes('longtask')
  ) {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries())
        p.longTasks.push({ start: e.startTime, ms: e.duration })
    }).observe({ entryTypes: ['longtask'] })
  }
  globalThis.__observeStreamRenderer = (renderer) => {
    p.renderer = renderer
    const gl = renderer.getContext(),
      ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'),
      pending = [],
      render = renderer.render.bind(renderer)
    p.gpuSupported = Boolean(ext)
    renderer.render = (scene, camera) => {
      const now = performance.now()
      if (p.previous) p.frames.push(now - p.previous)
      p.previous = now
      if (ext && gl.getParameter(ext.GPU_DISJOINT_EXT)) {
        p.disjoint++
        for (const q of pending.splice(0)) gl.deleteQuery(q)
      }
      while (
        pending.length &&
        gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)
      ) {
        const q = pending.shift()
        p.gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6)
        gl.deleteQuery(q)
      }
      const q = ext && pending.length < 8 ? gl.createQuery() : null
      if (q) gl.beginQuery(ext.TIME_ELAPSED_EXT, q)
      const start = performance.now()
      render(scene, camera)
      p.cpu.push(performance.now() - start)
      if (q) {
        gl.endQuery(ext.TIME_ELAPSED_EXT)
        pending.push(q)
      }
      if (!p.lastTrace || now - p.lastTrace > 1000) {
        p.lastTrace = now
        p.trace.push({
          ms: now,
          calls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          geometries: renderer.info.memory.geometries,
          textures: renderer.info.memory.textures,
          streaming: p.world?.streaming.snapshot(),
          lod: p.world?.optimizationStats(),
          heap: performance.memory?.usedJSHeapSize
        })
      }
    }
    renderer.domElement.addEventListener(
      'webglcontextlost',
      () => {
        for (const q of pending.splice(0)) gl.deleteQuery(q)
      },
      { once: true }
    )
  }
}
