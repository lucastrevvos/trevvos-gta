// CPU-only supplementary comparison: same real static world, same 60 Hz input.
// Requires Vite dev server (unbundled modules); no renderer is created here.
import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
const origin = process.argv[2] ?? 'http://127.0.0.1:5173'
const baseline = '12b3c10c003f06e328c0045e38917334ca9adcee'
const cache = 'node_modules/.cache/trevvos-30-baseline'
await mkdir(cache, { recursive: true })
for (const file of ['player.ts', 'physics.ts'])
  await writeFile(
    `${cache}/${file}`,
    execFileSync('git', [
      'show',
      `${baseline}:src/features/graphics-lab/${file}`
    ])
  )
const browser = await chromium.launch({
  args:
    process.platform === 'win32' ? ['--use-angle=d3d11', '--enable-gpu'] : []
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.goto(`${origin}/data/graphics-lab/LICENSE.txt`)
  const result = await page.evaluate(async () => {
    const [
      { loadLabData },
      { createWorld },
      { disposeCharacter },
      before,
      after
    ] = await Promise.all([
      import('/src/features/graphics-lab/geography.ts'),
      import('/src/features/graphics-lab/world.ts'),
      import('/src/shared/avatarAsset.ts'),
      import('/node_modules/.cache/trevvos-30-baseline/player.ts'),
      import('/src/features/graphics-lab/player.ts')
    ])
    const data = await loadLabData(new AbortController().signal),
      world = createWorld(data)
    const samples = []
    try {
      for (const [version, module] of [
        ['before', before],
        ['after', after]
      ]) {
        for (const mode of ['idle', 'walk', 'run']) {
          const state = module.createPlayer(world.surface)
          const speed = mode === 'idle' ? 0 : mode === 'walk' ? 1.5 : 4.5
          const input = {
            forward: 0,
            right: speed ? 1 : 0,
            run: mode === 'run'
          }
          const tick = () => {
            Object.assign(state, {
              x: 0,
              z: 0,
              y: world.surface(0, 0) + 0.03,
              velocityX: speed,
              velocityY: 0,
              velocityZ: 0,
              grounded: true,
              speed,
              remainder: 0
            })
            module.updatePlayer(
              state,
              input,
              0,
              1 / 60,
              world.colliders,
              world.playable,
              world.surface,
              world.slope
            )
          }
          for (let i = 0; i < 600; i++) tick()
          const batches = []
          for (let batch = 0; batch < 30; batch++) {
            const start = performance.now()
            for (let i = 0; i < 100; i++) tick()
            batches.push((performance.now() - start) / 100)
          }
          batches.sort((a, b) => a - b)
          samples.push({
            version,
            mode,
            meanMs: batches.reduce((a, b) => a + b, 0) / batches.length,
            batchP95Ms: batches[Math.floor(batches.length * 0.95)]
          })
        }
      }
      return { colliders: world.colliders.length, samples }
    } finally {
      disposeCharacter(world.root, Object.values(world.materials).flat())
    }
  })
  const payload = {
    baseline,
    browser: browser.version(),
    environment: 'Ryzen 7 5700U; native Chromium; no CPU throttle, no renderer',
    method:
      'Same origin in real world, reset to steady speed each call; 600 warm-up + 30 batches of 100 calls per mode. 60 Hz call, new physics internally 120 Hz. Times INCLUDE common reset/height lookup; batch p95 is NOT per-frame p95 or GPU time. Static world is built before timing.',
    ...result
  }
  await writeFile(
    'docs/playtests/issue-30/physics-cpu-comparison.json',
    JSON.stringify(payload, null, 2) + '\n'
  )
  console.log(JSON.stringify(payload))
} finally {
  await browser.close()
}
