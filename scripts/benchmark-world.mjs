// Observational Vite harness. Same route patches before/after; application files
// are never rewritten. Fixed 60 Hz simulation replay, native browser rendering.
import { chromium, expect } from '@playwright/test'
import { mkdir, writeFile, readFile, stat } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { cpus, platform, release } from 'node:os'
const [origin = 'http://127.0.0.1:5176', label = 'before', mode = 'on'] =
  process.argv.slice(2)
const output = process.env.TREVVOS_BENCH_OUTPUT ?? 'docs/playtests/issue-32'
const sourceRoot = process.env.TREVVOS_BENCH_ROOT ?? process.cwd()
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  args:
    process.platform === 'win32'
      ? ['--use-angle=d3d11', '--enable-gpu']
      : []
})
const page = await browser.newPage({
  viewport: { width: 1280, height: 800 },
  deviceScaleFactor: 1
})
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text())
})
await page.addInitScript(() => {
  const p = (globalThis.__labProbe = {
    controlled: false,
    stepping: false,
    candidates: 0,
    surfaces: 0,
    cpu: [],
    environmentCpu: [],
    audioCpu: [],
    npcCpu: [],
    npcAnimation: [],
    npcGraph: [],
    workCalls: [],
    workTriangles: [],
    longTasks: [],
    gpu: [],
    disjoint: 0
  })
  if (PerformanceObserver.supportedEntryTypes.includes('longtask'))
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries())
        p.longTasks.push({ start: entry.startTime, ms: entry.duration })
    }).observe({ entryTypes: ['longtask'] })
  globalThis.__labCount = (list) => {
    p.surfaces += list.length
    return list
  }
  globalThis.__probeRenderer = (renderer) => {
    p.renderer = renderer
    const gl = renderer.getContext(),
      ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
    p.gpuSupported = Boolean(ext)
    const pending = [],
      render = renderer.render.bind(renderer)
    renderer.render = (scene, camera) => {
      p.camera = camera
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
      const query = ext && pending.length < 8 ? gl.createQuery() : null
      if (query) gl.beginQuery(ext.TIME_ELAPSED_EXT, query)
      const start = performance.now()
      render(scene, camera)
      p.cpu.push(performance.now() - start)
      p.workCalls.push(renderer.info.render.calls)
      p.workTriangles.push(renderer.info.render.triangles)
      if (query) {
        gl.endQuery(ext.TIME_ELAPSED_EXT)
        pending.push(query)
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
})
await page.route('**/src/features/graphics-lab/*.ts*', async (route) => {
  const response = await route.fetch()
  let body = await response.text()
  if (
    process.env.TREVVOS_BENCH_SNAP === '1' &&
    route.request().url().includes('/worldRendering.ts')
  )
    body = body.replace(
      /const alpha = -Math\.expm1\([^\n]+/,
      'const alpha = 1;'
    )
  if (route.request().url().includes('/session.ts')) {
    body = body
      .replace(
        /pedestrians = createPedestrianSession\(template\);?/,
        (match) => `${match};globalThis.__labProbe.pedestrians=pedestrians;`
      )
      .replace(
        /environmentMs = performance.now\(\) - environmentStart;?/,
        (match) =>
          `${match};globalThis.__labProbe.environmentCpu.push(environmentMs);`
      )
      .replace(
        /scene\.add\(world\.root\);?/,
        (match) => `${match};globalThis.__labProbe.world = world;`
      )
      .replace(
        /renderer\.outputColorSpace\s*=\s*SRGBColorSpace;?/,
        (match) => `${match};globalThis.__probeRenderer(renderer);`
      )
      .replace(
        /world = createWorld\([^\n]+\);?/,
        (match) => `${match};globalThis.__labProbe.world = world;`
      )
      .replace(
        /const player = createPlayer\(world.surface\);?/,
        (match) => `${match};globalThis.__labProbe.player = player;`
      )
      .replace(
        /function update\(delta\) \{/,
        (match) =>
          `${match}if(globalThis.__labProbe.controlled&&!globalThis.__labProbe.stepping)return;`
      )
      .replace(
        'observer = new ResizeObserver(resize)',
        'globalThis.__labProbe.step = (dt) => {globalThis.__labProbe.stepping=true;try{update(dt)}finally{globalThis.__labProbe.stepping=false}};observer = new ResizeObserver(resize)'
      )
      .replace(
        /callbacks.status\(["']ready["']\)/,
        "globalThis.__labProbe.controlled=true;callbacks.status('ready')"
      )
  }
  if (route.request().url().includes('/physics.ts'))
    body = body.replace(
      /for \(const collider of (colliders|candidates)\) \{/g,
      (match) => `${match}globalThis.__labProbe.candidates++;`
    )
  if (route.request().url().includes('/soundscape.ts'))
    body = body.replace(
      /cpuMs = performance.now\(\) - started;?/,
      (match) => `${match};globalThis.__labProbe.audioCpu.push(cpuMs);`
    )
  if (route.request().url().includes('/pedestrianSession.ts'))
    body = body
      .replace(
        /cpuMs = performance.now\(\) - simulation;?/,
        (match) => `${match};globalThis.__labProbe.npcCpu.push(cpuMs);`
      )
      .replace(
        /animationMs = performance.now\(\) - animation;?/,
        (match) =>
          `${match};globalThis.__labProbe.npcAnimation.push(animationMs);`
      )
      .replace(
        /graphMs = performance.now\(\) - start;?/,
        (match) => `${match};globalThis.__labProbe.npcGraph.push(graphMs);`
      )
  if (route.request().url().includes('/world.ts'))
    body = body.replace(
      /of (areas|surfaces|areaCandidates|surfaceCandidates)\)/g,
      'of globalThis.__labCount($1))'
    )
  await route.fulfill({ response, body })
})
const cases = [
  { view: 'newsstand', profile: 'balanced', walk: false },
  { view: 'coast', profile: 'balanced', walk: false },
  ...['plaza', 'cathedral', 'palace', 'figueira'].map((view) => ({
    view,
    profile: 'balanced',
    walk: false
  })),
  ...['low', 'high', 'ambient-only'].map((profile) => ({
    view: 'plaza',
    profile,
    walk: false
  })),
  { view: 'plaza', profile: 'balanced', walk: true },
  { view: 'figueira', profile: 'balanced', walk: true, collision: true }
].filter((scenario) =>
  process.env.TREVVOS_BENCH_ONLY === 'equipment'
    ? scenario.view === 'newsstand'
    : scenario.view === 'newsstand'
      ? false
      : process.env.TREVVOS_BENCH_ONLY === 'coast'
        ? scenario.view === 'coast'
        : scenario.view === 'coast'
          ? false
          : process.env.TREVVOS_BENCH_ONLY === 'locomotion'
            ? scenario.view === 'plaza' &&
              scenario.profile === 'balanced' &&
              scenario.walk
            : process.env.TREVVOS_BENCH_ONLY === 'collision'
              ? scenario.collision
              : process.env.TREVVOS_BENCH_ONLY === 'plaza'
                ? scenario.view === 'plaza' &&
                  scenario.profile === 'balanced' &&
                  !scenario.walk
                : true
)
const samples = []
try {
  for (const scenario of cases) {
    await page.goto(
      `${origin}/graphics-lab?art=${process.env.TREVVOS_BENCH_ART ?? 'default'}&coast=${process.env.TREVVOS_BENCH_COAST ?? 'off'}&view=${scenario.view}&optimization=${mode}&streaming=${process.env.TREVVOS_BENCH_STREAMING ?? 'off'}&clock=paused&environment=${process.env.TREVVOS_BENCH_ENV ?? 'reference'}&hour=${process.env.TREVVOS_BENCH_HOUR ?? '14'}&weather=${process.env.TREVVOS_BENCH_WEATHER ?? 'clear'}&pedestrians=${process.env.TREVVOS_BENCH_NPCS ?? 'off'}`
    )
    await expect(
      page.getByRole('status', { name: 'Estado do Graphics Lab' })
    ).toContainText('Cenário pronto', { timeout: 30000 })
    await page.locator('.lab-settings>summary').click()
    if (process.env.TREVVOS_BENCH_AUDIO === 'on') {
      await page
        .getByRole('button', { name: 'Ativar áudio', exact: true })
        .click()
      await expect(page.getByLabel('Estado do áudio')).toHaveText('Ativo')
    }
    await page
      .getByLabel('Qualidade gráfica')
      .selectOption(
        process.env.TREVVOS_BENCH_PROFILE ??
          (scenario.profile === 'ambient-only' ? 'low' : scenario.profile)
      )
    if (process.env.TREVVOS_BENCH_SEA === 'reduced')
      await page
        .getByRole('checkbox', { name: 'Ondulações do mar' })
        .uncheck()
    if (scenario.profile === 'ambient-only')
      await page
        .getByRole('checkbox', { name: 'Luz solar de estudo' })
        .uncheck()
    await page.locator('.lab-settings>summary').click()
    await page.getByRole('button', { name: 'Explorar cenário' }).click()
    if (!scenario.walk && process.env.TREVVOS_BENCH_SKY === '1') {
      await page.mouse.move(800, 430)
      await page.mouse.down({ button: 'right' })
      await page.mouse.move(520, 230, { steps: 12 })
      await page.mouse.up({ button: 'right' })
    }
    async function frames(count, reset = false) {
      await page.evaluate(
        async ({ count, reset }) => {
          const p = globalThis.__labProbe
          if (!p.step || !p.renderer || !p.controlled)
            throw new Error('Vite probe anchors did not match')
          if (reset) {
            p.warmupLongTasks = p.longTasks
            p.measuredFrames = count
            p.cpu = []
            p.environmentCpu = []
            p.audioCpu = []
            p.npcCpu = []
            p.npcAnimation = []
            p.npcGraph = []
            p.workCalls = []
            p.workTriangles = []
            p.longTasks = []
            p.gpu = []
            p.candidates = 0
            p.surfaces = 0
            p.disjoint = 0
            p.frameIntervals = []
          }
          let previous = performance.now()
          for (let i = 0; i < count; i++) {
            await new Promise(globalThis.requestAnimationFrame)
            const now = performance.now()
            if (reset) p.frameIntervals.push(now - previous)
            previous = now
            p.step(1 / 60)
          }
        },
        { count, reset }
      )
    }
    await frames(Number(process.env.TREVVOS_BENCH_WARMUP ?? '120'))
    if (process.env.TREVVOS_BENCH_BICYCLE === '1') {
      await page.keyboard.press('e')
      await frames(30)
      await expect(page.getByLabel('Modo de transporte')).toHaveText(
        'Bicicleta'
      )
    }
    if (scenario.collision) await page.keyboard.down('Shift')
    if (scenario.walk)
      await page.keyboard.down(
        scenario.collision || process.env.TREVVOS_BENCH_BICYCLE === '1'
          ? 'w'
          : 'd'
      )
    await frames(
      Number(
        process.env.TREVVOS_BENCH_FRAMES ?? (scenario.collision ? 480 : 180)
      ),
      true
    )
    if (scenario.walk)
      await page.keyboard.up(
        scenario.collision || process.env.TREVVOS_BENCH_BICYCLE === '1'
          ? 'w'
          : 'd'
      )
    if (scenario.collision) await page.keyboard.up('Shift')
    const measurement = await page.evaluate(() => {
      const p = globalThis.__labProbe
      const stats = (values) => {
        const sorted = values.slice().sort((a, b) => a - b)
        return {
          samples: sorted.length,
          meanMs: values.reduce((a, b) => a + b, 0) / (values.length || 1),
          p95Ms:
            sorted[
              Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))
            ] ?? null,
          p99Ms:
            sorted[
              Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99))
            ] ?? null,
          maxMs: sorted.at(-1) ?? null
        }
      }
      const value = (name) =>
        globalThis.document.querySelector(`[aria-label="${name}"]`)
          ?.textContent
      const groups = p.world.root.children
        .map((object) => {
          let triangles = 0
          object.traverse((child) => {
            if (child.geometry)
              triangles +=
                ((child.geometry.index?.count ??
                  child.geometry.attributes.position?.count ??
                  0) /
                  3) *
                (child.isInstancedMesh ? child.count : 1)
          })
          return { name: object.name || object.type, triangles }
        })
        .sort((a, b) => b.triangles - a.triangles)
      return {
        fps: value('FPS do Lab'),
        frameIntervals: stats(p.frameIntervals ?? []),
        frameMs: value('Frame time do Lab'),
        p95Ms: value('P95 do Lab'),
        physicsMs: value('CPU física média'),
        physicsP95Ms: value('CPU física p95'),
        loadMs: value('Carga inicial do Lab'),
        heap: value('Heap do Lab'),
        gpu: value('GPU do Lab'),
        position: {
          x: p.player.x,
          y: p.player.y,
          z: p.player.z,
          distance: p.player.distance
        },
        camera: {
          position: p.camera.position.toArray(),
          quaternion: p.camera.quaternion.toArray()
        },
        calls: p.renderer.info.render.calls,
        triangles: p.renderer.info.render.triangles,
        geometries: p.renderer.info.memory.geometries,
        textures: p.renderer.info.memory.textures,
        resources: performance.getEntriesByType('resource').map((r) => ({
          path: new URL(r.name).pathname,
          transferBytes: r.transferSize,
          encodedBytes: r.encodedBodySize
        })),
        candidatesPerFrame: p.candidates / p.measuredFrames,
        surfaceCandidatesPerFrame: p.surfaces / p.measuredFrames,
        cpuRender: stats(p.cpu),
        environmentCpu: stats(p.environmentCpu),
        audioCpu: stats(p.audioCpu),
        audio: value('Diagnóstico do áudio'),
        pedestrians: p.pedestrians?.snapshot() ?? null,
        npcCpu: stats(p.npcCpu),
        npcAnimation: stats(p.npcAnimation),
        npcGraph: stats(p.npcGraph),
        workload: {
          callsMean: stats(p.workCalls).meanMs,
          callsP95: stats(p.workCalls).p95Ms,
          trianglesMean: stats(p.workTriangles).meanMs,
          trianglesP95: stats(p.workTriangles).p95Ms
        },
        longTasks: p.longTasks,
        warmupLongTasks: p.warmupLongTasks,
        environment: value('Ambiente atual'),
        environmentResources: value('Recursos ambientais'),
        gpuTime: p.gpuSupported ? stats(p.gpu) : null,
        gpuUnsupported: !p.gpuSupported,
        disjointSamples: p.disjoint,
        largestGroups: groups.slice(0, 8),
        optimization: p.world.optimizationStats?.() ?? null,
        streaming: p.world.streaming?.snapshot() ?? null
      }
    })
    const id = `${scenario.view}-${scenario.profile}${scenario.walk ? '-walk' : ''}${scenario.collision ? '-collision' : ''}`
    if (process.env.TREVVOS_BENCH_SHOTS !== '0')
      await page.screenshot({ path: `${output}/${label}-${id}.png` })
    samples.push({
      ...scenario,
      profile: process.env.TREVVOS_BENCH_PROFILE ?? scenario.profile,
      measurement
    })
    console.log(
      `${label} ${id}: ${measurement.calls} calls / ${measurement.triangles} triangles; physics ${measurement.physicsMs}ms; GPU ${JSON.stringify(measurement.gpuTime)}`
    )
  }
  expect(errors).toEqual([])
  const assets = {}
  for (const file of [
    'public/models/human/casual-walker.glb',
    'public/models/human/locomotion.json',
    'public/data/graphics-lab/praca-xv.json',
    'public/data/graphics-lab/terrain.json',
    ...(process.env.TREVVOS_BENCH_COAST === 'pilot'
      ? [
          'public/data/graphics-lab/coastal/catalog.json',
          'public/data/graphics-lab/coastal/mask.json'
        ]
      : [])
  ])
    assets[file] = {
      bytes: (await stat(file)).size,
      sha256: createHash('sha256')
        .update(await readFile(file))
        .digest('hex')
    }
  const sourceHashes = {}
  for (const file of [
    'world.ts',
    'summer.ts',
    'summerMaterials.ts',
    'materials.ts',
    'referenceViews.ts',
    'physics.ts',
    'player.ts',
    'session.ts',
    'worldRendering.ts',
    'spatialIndex.ts',
    'environment.ts',
    'environmentVisual.ts',
    'soundscape.ts',
    'soundAssets.ts',
    'soundModel.ts',
    'pedestrians.ts',
    'pedestrianGraph.ts',
    'pedestrianSession.ts',
    'pedestrianVisual.ts',
    'coast.ts',
    'sea.ts',
    'streamedWorld.ts',
    'regionData.ts'
  ]) {
    const bytes = await readFile(
      resolve(sourceRoot, 'src/features/graphics-lab', file)
    ).catch(() => null)
    if (bytes)
      sourceHashes[file] = createHash('sha256').update(bytes).digest('hex')
  }
  await writeFile(
    `${output}/${label}-world.json`,
    JSON.stringify(
      {
        commit: execFileSync(
          'git',
          ['-C', sourceRoot, 'rev-parse', 'HEAD'],
          {
            encoding: 'utf8'
          }
        ).trim(),
        sourceHashes,
        sourceDirty: Boolean(
          execFileSync(
            'git',
            ['-C', sourceRoot, 'status', '--porcelain', '--', 'src'],
            { encoding: 'utf8' }
          ).trim()
        ),
        browser: browser.version(),
        hardware: {
          cpu: cpus()[0]?.model,
          platform: platform(),
          osRelease: release()
        },
        origin,
        mode,
        art: process.env.TREVVOS_BENCH_ART ?? 'default',
        coast: process.env.TREVVOS_BENCH_COAST ?? 'off',
        sea: process.env.TREVVOS_BENCH_SEA ?? 'on',
        hour: process.env.TREVVOS_BENCH_HOUR ?? '14',
        weather: process.env.TREVVOS_BENCH_WEATHER ?? 'clear',
        fadeAblation: process.env.TREVVOS_BENCH_SNAP === '1',
        audio: process.env.TREVVOS_BENCH_AUDIO ?? 'off',
        pedestrians: process.env.TREVVOS_BENCH_NPCS ?? 'off',
        warmupTicks: Number(process.env.TREVVOS_BENCH_WARMUP ?? '120'),
        bicycle: process.env.TREVVOS_BENCH_BICYCLE === '1',
        measuredTicks: Number(process.env.TREVVOS_BENCH_FRAMES ?? '180'),
        method:
          'Vite observational route instrumentation, no app files changed; fixed 60Hz simulation; warm-up/measured tick counts configured below (30 extra ticks to mount bicycle), native RAF rendering; 1280x800 DPR1 D3D11, no throttle, caches retained. Count instrumentation adds overhead; identical probes before/after. GPU only valid non-disjoint elapsed queries, asynchronous.',
        errors,
        assets,
        samples
      },
      null,
      2
    ) + '\n'
  )
} catch (error) {
  await writeFile(
    `${output}/${label}-failure.json`,
    JSON.stringify(
      {
        message: String(error),
        errors,
        url: page.url(),
        body: await page
          .locator('body')
          .innerText({ timeout: 2000 })
          .catch(() => '')
      },
      null,
      2
    )
  )
  await page
    .screenshot({ path: `${output}/${label}-failure.png` })
    .catch(() => {})
  throw error
} finally {
  await page.unrouteAll({ behavior: 'wait' })
  await browser.close()
}
