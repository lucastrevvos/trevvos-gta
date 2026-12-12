import { expect, test, type Page } from '@playwright/test'
import { writeFile } from 'node:fs/promises'

test.use({ video: { mode: 'on', size: { width: 960, height: 600 } } })

async function startGame(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('status', { name: 'Estado do mapa' })).toHaveText('Mapa carregado', { timeout: 30_000 })
  await page.getByRole('button', { name: 'Controlar personagem' }).isVisible().then(async (visible) => {
    if (!visible) await page.getByText('Visão 2D / 3D', { exact: true }).click()
  })
  await expect(page.getByRole('status', { name: 'Estado do personagem' })).toContainText('Personagem pronto', { timeout: 20_000 })
  await page.getByRole('button', { name: 'Controlar personagem' }).click()
  await expect(page.getByRole('button', { name: 'Acompanhar', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('Zoom do mapa')).toHaveText('21.2')
  await page.waitForTimeout(1400)
}

function meters(a: number[], b: number[]) {
  const rad = Math.PI / 180
  const h = Math.sin((b[0] - a[0]) * rad / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin((b[1] - a[1]) * rad / 2) ** 2
  return 2 * 6371008.8 * Math.asin(Math.sqrt(h))
}

test('acompanha sem saltos, mantém HUD legível e alterna visão livre sem perder WASD', async ({ page }, testInfo) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await startGame(page)
  await expect(page.getByText('Nenhuma missão ativa', { exact: true })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Minimapa simplificado da área' })).toBeVisible()
  await expect(page.locator('.minimap-roads path').first()).toBeAttached({ timeout: 15_000 })
  await expect(page.locator('.map-readout')).toBeHidden()
  const samplesPromise = page.evaluate(() => new Promise<{ time: number; center: number[]; player: number[] }[]>((resolve) => {
    const values: { time: number; center: number[]; player: number[] }[] = []
    const start = performance.now()
    let previous = ''
    const read = (name: string) => document.querySelector(`[aria-label="${name}"]`)?.textContent ?? ''
    function frame(now: number) {
      const center = read('Posição do mapa')
      if (center !== previous) {
        previous = center
        values.push({ time: now - start, center: center.split(' / ').map(Number), player: read('Posição do personagem').split(' / ').map(Number) })
      }
      if (now - start < 6500) requestAnimationFrame(frame)
      else resolve(values)
    }
    requestAnimationFrame(frame)
  }))
  await page.keyboard.down('w')
  await expect(page.getByLabel('Velocidade do personagem')).toContainText('1.5')
  await page.waitForTimeout(2500)
  await page.screenshot({ path: testInfo.outputPath('hud-follow-desktop.png') })
  await page.keyboard.up('w')
  await page.keyboard.down('ArrowRight')
  await page.waitForTimeout(2500)
  await page.keyboard.up('ArrowRight')
  const samples = await samplesPromise
  const steps = samples.slice(1).map((sample, index) => meters(samples[index].center, sample.center))
  const lags = samples.map((sample) => meters(sample.center, sample.player))
  expect(samples.length).toBeGreaterThan(20)
  expect(Math.max(...steps)).toBeLessThan(0.7)
  expect(Math.max(...lags)).toBeLessThan(1.2)
  const report = { metric: 'Centro geográfico real publicado até 10 Hz; não trajetória de pixels a cada frame',
    samples: samples.length, maxCenterStepMeters: Math.max(...steps), maxLagMeters: Math.max(...lags), raw: samples }
  await writeFile(testInfo.outputPath('camera-smoothness.json'), JSON.stringify(report, null, 2))
  console.log(JSON.stringify({ ...report, raw: undefined }))

  await page.getByRole('button', { name: 'Câmera livre', exact: true }).click()
  const freeCenter = await page.getByLabel('Posição do mapa').innerText()
  const oldPlayer = await page.getByLabel('Posição do personagem').innerText()
  await page.keyboard.down('a'); await page.waitForTimeout(700); await page.keyboard.up('a')
  expect(await page.getByLabel('Posição do mapa').innerText()).toBe(freeCenter)
  expect(await page.getByLabel('Posição do personagem').innerText()).not.toBe(oldPlayer)
  await page.getByRole('button', { name: 'Acompanhar', exact: true }).click()
  await page.waitForTimeout(1800)
  const canvas = page.locator('canvas')
  await canvas.hover()
  await page.mouse.down(); await page.mouse.move(550, 430, { steps: 8 }); await page.mouse.up()
  await expect(page.getByRole('button', { name: 'Câmera livre', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Acompanhar', exact: true }).click()
  await page.getByRole('button', { name: 'Aproximar', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Câmera livre', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Acompanhar', exact: true }).click()
  await page.getByText('Visão 2D / 3D', { exact: true }).click()
  await page.getByRole('checkbox', { name: 'Relevo experimental' }).check()
  await expect(page.getByRole('status', { name: 'Solo do personagem' })).toContainText('Pés no DEM', { timeout: 25_000 })
  await page.getByText('Visão 2D / 3D', { exact: true }).click()
  await canvas.focus()
  await page.keyboard.down('w'); await page.waitForTimeout(500); await page.keyboard.up('w')
  await page.screenshot({ path: testInfo.outputPath('hud-terrain.png') })
  await expect(page.locator('canvas')).toHaveCount(1)
  await expect(page.getByRole('link', { name: '© OpenStreetMap contributors' })).toBeVisible()
  expect(errors).toEqual([])
})

test('HUD em paisagem e redimensionamento preservam controles e atribuição', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await startGame(page)
  await page.keyboard.down('w'); await page.waitForTimeout(800); await page.keyboard.up('w')
  const hud = await page.getByRole('complementary', { name: 'HUD do jogador' }).boundingBox()
  expect(hud && hud.x >= 0 && hud.y >= 0 && hud.x + hud.width <= 844 && hud.y + hud.height < 390).toBeTruthy()
  await page.screenshot({ path: testInfo.outputPath('hud-landscape.png') })
  await page.setViewportSize({ width: 390, height: 640 })
  await page.waitForTimeout(1000)
  await expect(page.getByRole('button', { name: 'Acompanhar', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: '© OpenStreetMap contributors' })).toBeVisible()
  await page.getByRole('button', { name: 'Afastar', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Câmera livre', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Sair do controle' }).click()
  await page.getByText('Visão 2D / 3D', { exact: true }).click()
  await page.getByRole('button', { name: 'Mapa 2D' }).click()
  await expect(page.getByLabel('Inclinação atual')).toHaveText('0°')
  await expect(page.locator('canvas')).toHaveCount(1)
})

test.describe('HUD móvel', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
  test('compara custo do minimapa sem duplicar canvas/renderer e explica borda provisória', async ({ page }, testInfo) => {
    test.setTimeout(90_000)
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    await cdp.send('Performance.enable')
    await startGame(page)
    async function measure(key: string) {
      await page.locator('canvas').focus()
      await page.keyboard.down(key)
      const samples = await page.evaluate(() => new Promise<number[]>((resolve) => {
        const values: number[] = []; const start = performance.now(); let previous = start
        function frame(now: number) {
          values.push(now - previous); previous = now
          if (now - start < 2400) requestAnimationFrame(frame)
          else resolve(values.slice(1).sort((a, b) => a - b))
        }
        requestAnimationFrame(frame)
      }))
      await page.keyboard.up(key)
      return { samples: samples.length, medianIntervalMs: samples[Math.floor(samples.length * 0.5)], p95IntervalMs: samples[Math.floor(samples.length * 0.95)] }
    }
    const minimapOn = await measure('w')
    const pathCount = await page.locator('.minimap-roads path').count()
    expect(pathCount).toBeGreaterThan(0)
    expect(pathCount).toBeLessThanOrEqual(80)
    await page.screenshot({ path: testInfo.outputPath('hud-mobile.png') })
    await page.getByText('Visão 2D / 3D', { exact: true }).click()
    await page.getByRole('checkbox', { name: 'Minimapa simplificado' }).uncheck()
    await page.getByText('Visão 2D / 3D', { exact: true }).click()
    await expect(page.getByRole('img', { name: 'Minimapa simplificado da área' })).toHaveCount(0)
    const minimapOff = await measure('s')
    const metrics = await cdp.send('Performance.getMetrics')
    const heap = metrics.metrics.find((value: { name: string; value: number }) => value.name === 'JSHeapUsedSize')?.value
    const report = { environment: 'Chromium/Windows 390x844 DPR3 CPU4x; não celular físico nem FPS de GPU',
      minimapOn, minimapOff, paths: pathCount, canvases: await page.locator('canvas').count(), jsHeapBytes: heap,
      note: 'SVG de vias carregadas, sem fetch próprio/contexto WebGL. Comparação sequencial com variação de carga; DEM desligado.' }
    await writeFile(testInfo.outputPath('hud-performance.json'), JSON.stringify(report, null, 2))
    console.log(JSON.stringify(report))
    expect(report.canvases).toBe(1)
    const hud = await page.getByRole('complementary', { name: 'HUD do jogador' }).boundingBox()
    expect(hud && hud.x >= 0 && hud.x + hud.width <= 390).toBeTruthy()

    await page.locator('canvas').focus()
    await page.keyboard.down('w')
    await expect(page.getByRole('status', { name: 'Limite temporário de exploração' })).toContainText('não é uma barreira física nem uma regra definitiva', { timeout: 45_000 })
    await page.keyboard.up('w')
    await expect(page.getByLabel('Velocidade do personagem')).toContainText('0.0')
    await page.screenshot({ path: testInfo.outputPath('hud-temporary-boundary.png') })
    await page.keyboard.down('s'); await page.waitForTimeout(600); await page.keyboard.up('s')
    await expect(page.getByRole('status', { name: 'Limite temporário de exploração' })).toHaveCount(0)
  })
})
