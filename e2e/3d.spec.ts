import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { writeFile } from 'node:fs/promises'

async function waitForMap(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('status', { name: 'Estado do mapa' })).toHaveText('Mapa carregado', { timeout: 30_000 })
}

async function enable3D(page: Page) {
  await page.getByText('Visão 2D / 3D', { exact: true }).click()
  await page.getByRole('button', { name: 'Edifícios 3D' }).click()
  await expect(page.getByRole('status', { name: 'Cobertura 3D' })).toHaveText('Edifícios disponíveis nesta vista.', { timeout: 20_000 })
}

async function capture(page: Page, testInfo: TestInfo, name: string) {
  const path = testInfo.outputPath(`${name}.png`)
  await page.screenshot({ path })
  await testInfo.attach(name, { path, contentType: 'image/png' })
}

test('edifícios reais, inclinação, terreno e retorno ao mapa 2D', async ({ page }, testInfo) => {
  const errors: string[] = []
  let demRequests = 0
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (request) => { if (request.url().includes('elevation-tiles-prod')) demRequests++ })
  await waitForMap(page)
  expect(demRequests).toBe(0)
  await enable3D(page)
  await expect(page.getByLabel('Inclinação atual')).toHaveText('55°')
  await page.getByRole('slider', { name: 'Inclinação da câmera' }).fill('45')
  await expect(page.getByLabel('Inclinação atual')).toHaveText('45°')

  // Seleciona geometria real, sem expor a instância MapLibre como global de teste.
  for (const y of [0.5, 0.6, 0.7, 0.4]) {
    for (const x of [0.5, 0.6, 0.7, 0.4]) {
      await page.mouse.click(x * 1280, y * 800)
      if (await page.getByLabel('Edificação selecionada').count()) break
    }
    if (await page.getByLabel('Edificação selecionada').count()) break
  }
  await expect(page.getByLabel('Edificação selecionada')).toContainText('Altura:')
  await expect(page.getByText('Azul: altura do provedor, pode ser estimada.')).toBeVisible()
  await capture(page, testInfo, 'buildings-3d-desktop')
  await page.getByRole('checkbox', { name: 'Relevo experimental' }).check()
  await expect(page.getByRole('status', { name: 'Estado do relevo' })).toContainText('Relevo ativo', { timeout: 25_000 })
  expect(demRequests).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Afastar', exact: true }).click({ clickCount: 2, delay: 400 })
  await expect(page.getByLabel('Zoom do mapa')).toHaveText('14.0')
  await expect(page.getByRole('status', { name: 'Estado do relevo' })).toContainText('Relevo ativo', { timeout: 25_000 })
  await capture(page, testInfo, 'terrain-3d-desktop')
  await page.getByRole('button', { name: 'Mapa 2D' }).click()
  await expect(page.getByLabel('Inclinação atual')).toHaveText('0°')
  await expect(page.getByRole('checkbox', { name: 'Relevo experimental' })).not.toBeChecked()
  await expect(page.locator('canvas.maplibregl-canvas')).toHaveCount(1)
  expect(errors).toEqual([])
})

test('DEM bloqueado e região sem edifícios mantêm fallback navegável', async ({ page }) => {
  await page.route('https://s3.amazonaws.com/elevation-tiles-prod/**', (route) => route.abort())
  await waitForMap(page)
  await enable3D(page)
  await page.getByRole('checkbox', { name: 'Relevo experimental' }).check()
  await expect(page.getByRole('status', { name: 'Estado do relevo' })).toContainText('Base plana preservada')
  await expect(page.getByRole('status', { name: 'Estado do mapa' })).toHaveText('Mapa carregado')
  await page.getByRole('button', { name: 'Mapa 2D' }).click()
  // MVT vazio simula uma região sem footprints; não criamos volumes fictícios.
  await page.route(/tiles\.openfreemap\.org\/planet\/.+\.pbf$/, (route) =>
    route.fulfill({ status: 200, contentType: 'application/vnd.mapbox-vector-tile', body: Buffer.alloc(0) }))
  await page.reload()
  await expect(page.getByRole('status', { name: 'Estado do mapa' })).toHaveText('Mapa carregado', { timeout: 30_000 })
  await page.getByText('Visão 2D / 3D', { exact: true }).click()
  await page.getByRole('button', { name: 'Edifícios 3D' }).click()
  await expect(page.getByRole('status', { name: 'Cobertura 3D' })).toContainText('Mapa base preservado', { timeout: 15_000 })
  await page.getByRole('button', { name: 'Mapa 2D' }).click()
  await expect(page.getByLabel('Inclinação atual')).toHaveText('0°')
})

async function navigationSample(page: Page) {
  const viewport = page.viewportSize()
  if (!viewport) throw new Error('Viewport indisponível')
  const initialPosition = await page.getByLabel('Posição do mapa').textContent()
  const [intervals] = await Promise.all([
    page.evaluate(() => new Promise<number[]>((resolve) => {
      const samples: number[] = []
      const start = performance.now()
      let previous = start
      function frame(now: number) {
        samples.push(now - previous)
        previous = now
        if (now - start < 1500) requestAnimationFrame(frame)
        else resolve(samples)
      }
      requestAnimationFrame(frame)
    })),
    (async () => {
      await page.mouse.move(viewport.width * 0.6, viewport.height * 0.5)
      await page.mouse.down()
      await page.mouse.move(viewport.width * 0.72, viewport.height * 0.53, { steps: 60 })
      await page.mouse.up()
    })(),
  ])
  await expect(page.getByLabel('Posição do mapa')).not.toHaveText(initialPosition ?? '')
  const sorted = intervals.slice(1).sort((a, b) => a - b)
  return {
    samples: sorted.length,
    medianFrameIntervalMs: sorted[Math.floor(sorted.length * 0.5)],
    p95FrameIntervalMs: sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))],
  }
}

test.describe('perfil móvel emulado', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
  test('compara navegação 2D/3D com CPU 4× e gera captura', async ({ page }, testInfo) => {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    await cdp.send('Performance.enable')
    await waitForMap(page)
    const baseline = await navigationSample(page)
    await enable3D(page)
    await expect(page.getByRole('slider', { name: 'Inclinação da câmera' })).toHaveAttribute('max', '50')
    await page.getByText('Visão 2D / 3D', { exact: true }).click()
    const threeDimensional = await navigationSample(page)
    await expect(page.getByRole('status', { name: 'Cobertura 3D' })).toHaveText('Edifícios disponíveis nesta vista.')
    const physicalCanvasWidth = await page.locator('canvas.maplibregl-canvas').evaluate((canvas) => (canvas as HTMLCanvasElement).width)
    expect(physicalCanvasWidth).toBeLessThanOrEqual(Math.ceil(390 * 1.25))
    await capture(page, testInfo, 'buildings-3d-mobile')
    const metrics = await cdp.send('Performance.getMetrics')
    const heap = metrics.metrics.find((metric: { name: string; value: number }) => metric.name === 'JSHeapUsedSize')?.value
    const report = {
      environment: 'Chromium local, viewport 390x844, DPR 3, CPU 4x; GPU/rádio de celular real não simulados',
      metric: 'Intervalos requestAnimationFrame durante drag; proxy de responsividade, não FPS de renderização do MapLibre',
      baseline2D: baseline, buildings3D: threeDimensional, jsHeapBytes: heap,
      physicalCanvasWidth, terrain: 'off (comparação isolada de extrusões)',
    }
    const reportPath = testInfo.outputPath('mobile-performance.json')
    await writeFile(reportPath, JSON.stringify(report, null, 2))
    await testInfo.attach('mobile-performance.json', { path: reportPath, contentType: 'application/json' })
    console.log(JSON.stringify(report))
  })
})
