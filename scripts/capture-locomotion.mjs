// Actual browser capture; no synthetic city, pose rendering or physics fixtures.
// PLAYWRIGHT_BROWSERS_PATH=... node scripts/capture-locomotion.mjs [origin]
import { chromium, expect } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'

const origin = process.argv[2] ?? 'http://127.0.0.1:5173'
const output = 'docs/playtests/issue-30'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  args:
    process.platform === 'win32' ? ['--use-angle=d3d11', '--enable-gpu'] : []
})
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  deviceScaleFactor: 1,
  recordVideo: {
    dir: join(tmpdir(), `trevvos-30-${process.pid}`),
    size: { width: 960, height: 600 }
  }
})
const page = await context.newPage(),
  video = page.video()
const errors = [],
  external = [],
  events = []
const started = Date.now()
page.on('pageerror', (error) => errors.push(error.message))
page.on('request', (request) => {
  if (new URL(request.url()).origin !== origin) external.push(request.url())
})
async function read(name) {
  return page.getByLabel(name, { exact: true }).textContent()
}
async function mark(event, image) {
  const snapshot = await page.evaluate(() => {
    const value = (name) =>
      globalThis.document.querySelector(`[aria-label="${name}"]`)?.textContent
    return {
      at: Date.now(),
      position: value('Posição local do jogador'),
      speed: value('Velocidade efetiva no Lab'),
      distance: value('Distância percorrida no Lab'),
      ground: value('Contato com o solo'),
      slope: value('Inclinação do solo'),
      animationWeights: value('Pesos de animação'),
      exploration: value('Estado da exploração')
    }
  })
  const { at, ...values } = snapshot
  events.push({ seconds: (at - started) / 1000, event, ...values })
  if (image) await page.screenshot({ path: `${output}/${image}.png` })
}
async function enter(view = 'plaza') {
  await page.goto(`${origin}/graphics-lab?view=${view}`)
  await expect(
    page.getByRole('status', { name: 'Estado do Graphics Lab' })
  ).toContainText('Cenário pronto', { timeout: 30000 })
  await page.getByRole('button', { name: 'Explorar cenário' }).click()
  await page.waitForTimeout(1800)
}
try {
  await enter()
  const gpu = await read('GPU do Lab')
  await mark('idle / baseline camera', 'after-desktop')
  await page.keyboard.down('d')
  await page.waitForTimeout(180)
  await mark('walk acceleration: first partial speed')
  await page.waitForTimeout(500)
  await mark('steady walking', 'walk')
  await page.keyboard.down('Shift')
  await page.waitForTimeout(250)
  await mark('run acceleration: partial speed')
  await page.waitForTimeout(650)
  await mark('running at maximum', 'run')
  await page.keyboard.up('d')
  await page.keyboard.up('Shift')
  await page.waitForTimeout(250)
  await mark('braking with remaining inertia', 'braking')
  await page.waitForTimeout(950)
  await mark('settled after braking')
  await page.keyboard.down('ArrowLeft')
  await page.waitForTimeout(1100)
  await page.keyboard.up('ArrowLeft')
  await page.keyboard.down('d')
  await page.waitForTimeout(120)
  await mark('direction reversal: braking before turning')
  await page.waitForTimeout(1100)
  await mark('direction reversed naturally', 'direction')
  await page.keyboard.up('d')
  await page.waitForTimeout(600)
  await page.mouse.move(900, 430)
  await page.mouse.down()
  await page.mouse.move(700, 420, { steps: 24 })
  await page.mouse.up()
  await page.waitForTimeout(800)
  await mark('orbit / stopped')

  await enter('cathedral')
  await mark('inclined DEM route: start')
  await page.keyboard.down('s')
  await page.waitForTimeout(3200)
  await mark('inclined DEM and local pavement: walking', 'slope')
  await page.keyboard.up('s')
  await page.waitForTimeout(700)
  await mark('inclined DEM: stable contact at rest')
  await page.keyboard.down('d')
  await page.waitForTimeout(2500)
  await page.keyboard.up('d')
  await page.waitForTimeout(700)
  await mark('local paving transition / contact', 'pavement')

  await enter('figueira')
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  await expect(
    page.getByRole('status', { name: 'Estado da exploração' })
  ).toContainText('Obstáculo', { timeout: 12000 })
  await page.waitForTimeout(800)
  await mark('mapped fence/support collision while running', 'collision')
  await page.keyboard.down('d')
  await page.waitForTimeout(1300)
  await mark('lateral slide along obstacle', 'wall-slide')
  await page.keyboard.up('w')
  await page.keyboard.up('d')
  await page.keyboard.up('Shift')
  await page.keyboard.down('s')
  await page.waitForTimeout(1200)
  await page.keyboard.up('s')
  await page.waitForTimeout(900)
  await mark('released corner / braking to idle')
  expect(errors).toEqual([])
  expect(external).toEqual([])
  await context.close()
  const raw = await video.path()
  const ffmpeg =
    process.env.TREVVOS_FFMPEG ??
    join(
      process.env.PLAYWRIGHT_BROWSERS_PATH,
      'ffmpeg-1013',
      'ffmpeg-win64.exe'
    )
  execFileSync(
    ffmpeg,
    [
      '-y',
      '-i',
      raw,
      '-an',
      '-c:v',
      'libvpx-vp9',
      '-b:v',
      '0',
      '-crf',
      '36',
      '-deadline',
      'realtime',
      '-cpu-used',
      '5',
      `${output}/gameplay.webm`
    ],
    { stdio: 'ignore' }
  )
  await writeFile(
    `${output}/gameplay.json`,
    JSON.stringify(
      {
        browser: browser.version(),
        gpu,
        viewport: '1280x800 DPR1',
        video:
          'actual Chromium recording; 960x600 VP9 25fps; includes real scene reloads',
        strictMode: true,
        events,
        errors,
        externalRequests: external
      },
      null,
      2
    ) + '\n'
  )
  console.log(
    JSON.stringify({
      events: events.length,
      errors,
      external,
      video: `${output}/gameplay.webm`
    })
  )
} finally {
  await browser.close()
}
