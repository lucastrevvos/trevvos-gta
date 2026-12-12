import { chromium, expect } from '@playwright/test'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { walkCorridor } from '../e2e/streaming-driver.ts'
import { installStreamProbe } from './stream-render-probe.mjs'
const output = 'docs/playtests/issue-34',
  origin = process.argv[2] ?? 'http://127.0.0.1:5173'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  args: ['--use-angle=d3d11', '--enable-gpu']
})
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  deviceScaleFactor: 1,
  recordVideo: {
    dir: join(tmpdir(), `trevvos34-${process.pid}`),
    size: { width: 960, height: 600 }
  }
})
const page = await context.newPage(),
  video = page.video(),
  errors = [],
  events = [],
  requests = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('request', (r) => {
  if (r.url().includes('/data/graphics-lab/')) requests.push(r.url())
})
let navigations = 0
page.on('framenavigated', (f) => {
  if (f === page.mainFrame()) navigations++
})
const started = Date.now()
await page.addInitScript(installStreamProbe)
await page.route(
  '**/src/features/graphics-lab/session.ts*',
  async (route) => {
    const response = await route.fetch()
    const body = (await response.text())
      .replace(
        /renderer\.outputColorSpace\s*=\s*SRGBColorSpace;?/,
        (m) => `${m};globalThis.__observeStreamRenderer(renderer);`
      )
      .replace(
        /scene\.add\(world\.root\);?/,
        (m) => `${m};globalThis.__streamProbe.world=world;`
      )
    await route.fulfill({ response, body })
  }
)
async function mark(name) {
  await page.waitForTimeout(1000)
  const row = await page.evaluate(() => {
    const val = (name) =>
      globalThis.document.querySelector(`[aria-label="${name}"]`)?.textContent
    return Object.fromEntries(
      [
        'Posição local do jogador',
        'Distância percorrida no Lab',
        'FPS do Lab',
        'Frame time do Lab',
        'P95 do Lab',
        'CPU física média',
        'CPU física p95',
        'Triângulos do Lab',
        'Draw calls do Lab',
        'Heap do Lab',
        'Carga inicial do Lab',
        'GPU do Lab',
        'Regiões residentes',
        'Regiões pendentes',
        'Regiões descarregadas',
        'Streaming geográfico'
      ].map((n) => [n, val(n)])
    )
  })
  const performanceSample = await page.evaluate(() => {
    const p = globalThis.__streamProbe
    const stats = (values) => {
      const s = values.slice().sort((a, b) => a - b)
      return {
        samples: s.length,
        meanMs: s.reduce((a, b) => a + b, 0) / (s.length || 1),
        p95Ms: s[Math.floor(s.length * 0.95)] ?? null,
        maxMs: s.at(-1) ?? null
      }
    }
    const result = {
      cpuRender: stats(p.cpu),
      gpu: p.gpuSupported ? stats(p.gpu) : null,
      frame: stats(p.frames),
      disjoint: p.disjoint,
      trace: p.trace,
      longTasks: p.longTasks
    }
    p.cpu = []
    p.gpu = []
    p.frames = []
    p.trace = []
    p.longTasks = []
    return result
  })
  events.push({
    name,
    seconds: (Date.now() - started) / 1000,
    ...row,
    performanceSample
  })
  console.log(name, JSON.stringify(row))
  await page.screenshot({ path: `${output}/route-${name}.png` })
}
try {
  await page.goto(`${origin}/graphics-lab`)
  await expect(page.locator('.lab-status')).toContainText(
    'Cenário pronto',
    { timeout: 30000 }
  )
  await page.getByRole('button', { name: 'Explorar cenário' }).click()
  await page.waitForTimeout(4000)
  await mark('start')
  await walkCorridor(page, mark)
  await page.waitForTimeout(2500)
  await mark('settled')
  expect(navigations).toBe(1)
  expect(errors).toEqual([])
} finally {
  await writeFile(
    `${output}/continuous-route.json`,
    JSON.stringify(
      {
        method:
          'Native keyboard and mouse; HUD read only; no teleport, clock manipulation, preset or page reload.',
        viewport: '1280x800 DPR1 D3D11 balanced',
        browser: browser.version(),
        sourceHashes: Object.fromEntries(await Promise.all(['world.ts','streaming.ts','streamedWorld.ts','regionData.ts','harborLandmarks.ts','session.ts'].map(async file=>[file,createHash('sha256').update(await readFile(`src/features/graphics-lab/${file}`)).digest('hex')]))),
        navigations,
        events,
        requests,
        errors
      },
      null,
      2
    ) + '\n'
  )
  await context.close()
  await video.saveAs(`${output}/continuous-route.webm`)
  await browser.close()
}
