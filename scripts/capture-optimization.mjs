import { chromium, expect } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
const origin = process.argv[2] ?? 'http://127.0.0.1:5173'
const output = 'docs/playtests/issue-32'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  args:
    process.platform === 'win32' ? ['--use-angle=d3d11', '--enable-gpu'] : []
})
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  deviceScaleFactor: 1,
  recordVideo: {
    dir: join(tmpdir(), `trevvos-32-${process.pid}`),
    size: { width: 960, height: 600 }
  }
})
const page = await context.newPage(),
  video = page.video(),
  errors = [],
  events = []
const started = Date.now()
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text())
})
async function enter(view) {
  await page.goto(`${origin}/graphics-lab?view=${view}`)
  await expect(
    page.getByRole('status', { name: 'Estado do Graphics Lab' })
  ).toContainText('Cenário pronto', { timeout: 30000 })
  await page.getByRole('button', { name: 'Explorar cenário' }).click()
  await page.waitForTimeout(1600)
}
async function mark(event) {
  const snapshot = await page.evaluate(() => {
    const value = (name) =>
      globalThis.document.querySelector(`[aria-label="${name}"]`)?.textContent
    return {
      position: value('Posição local do jogador'),
      speed: value('Velocidade efetiva no Lab'),
      mode: value('Estado da otimização'),
      far: value('Grupos em LOD distante'),
      transitions: value('Transições LOD'),
      candidates: value('Colisores consultados'),
      surfaces: value('Superfícies consultadas'),
      ground: value('Contato com o solo')
    }
  })
  events.push({ seconds: (Date.now() - started) / 1000, event, ...snapshot })
}
try {
  await enter('plaza')
  await mark('optimized / near plaza')
  await page.keyboard.down('d')
  await page.waitForTimeout(1000)
  await page.keyboard.down('Shift')
  await page.waitForTimeout(3200)
  await mark('running / local queries / LOD while moving')
  await page.keyboard.up('Shift')
  await page.waitForTimeout(1200)
  await page.keyboard.up('d')
  await page.waitForTimeout(900)
  await page.mouse.move(850, 420)
  await page.mouse.down()
  await page.mouse.move(480, 435, { steps: 40 })
  await page.mouse.up()
  await page.waitForTimeout(1000)
  await mark('orbit / silhouettes and local shadows')
  await page.keyboard.down('a')
  await page.waitForTimeout(1800)
  await page.keyboard.up('a')
  await page.waitForTimeout(800)
  await enter('palace')
  await mark('near palace retains original architecture')
  await page.mouse.move(780, 410)
  await page.mouse.down()
  await page.mouse.move(920, 430, { steps: 30 })
  await page.mouse.up()
  await page.waitForTimeout(1000)
  await page.locator('.lab-settings>summary').click()
  await page.getByLabel('Qualidade gráfica').selectOption('low')
  await page.waitForTimeout(800)
  await mark('low profile / same geography')
  await page.getByLabel('Qualidade gráfica').selectOption('high')
  await page.waitForTimeout(800)
  await page.getByLabel('Modo de comparação gráfica').selectOption('off')
  await expect(
    page.getByRole('status', { name: 'Estado do Graphics Lab' })
  ).toContainText('Cenário pronto')
  await page.waitForTimeout(1300)
  await mark('reference mode / full geometry and exhaustive queries')
  await page.locator('.lab-settings>summary').click()
  await page.getByLabel('Modo de comparação gráfica').selectOption('on')
  await expect(
    page.getByRole('status', { name: 'Estado do Graphics Lab' })
  ).toContainText('Cenário pronto')
  await page.waitForTimeout(1200)
  await enter('cathedral')
  await mark('near cathedral / preserved silhouette')
  await page.keyboard.down('s')
  await page.waitForTimeout(2000)
  await page.keyboard.up('s')
  await page.waitForTimeout(700)
  await enter('figueira')
  await mark('protected figueira foliage and branches')
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  await expect(
    page.getByRole('status', { name: 'Estado da exploração' })
  ).toContainText('Obstáculo', { timeout: 12000 })
  await page.waitForTimeout(500)
  await mark('collision independent of visual LOD')
  await page.keyboard.down('d')
  await page.waitForTimeout(1100)
  await page.keyboard.up('w')
  await page.keyboard.up('d')
  await page.keyboard.up('Shift')
  await page.keyboard.down('s')
  await page.waitForTimeout(900)
  await page.keyboard.up('s')
  await page.waitForTimeout(800)
  await mark('recovered / stable ground')
  expect(errors).toEqual([])
  const gpu = await page.getByLabel('GPU do Lab').textContent()
  await context.close()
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
      await video.path(),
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
        viewport:
          '1280x800 DPR1, actual Chromium application, Vite/StrictMode; video 960x600 25fps; NOT a performance measurement',
        events,
        errors
      },
      null,
      2
    ) + '\n'
  )
  console.log(JSON.stringify({ events: events.length, errors }))
} finally {
  await browser.close()
}
