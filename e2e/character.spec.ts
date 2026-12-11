import { expect, test } from '@playwright/test'
import { writeFile } from 'node:fs/promises'

test('personagem local em escala geográfica, inspeção e relevo preservados', async ({ page }, testInfo) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error' && /THREE|WebGL|shader/i.test(message.text())) errors.push(message.text())
  })
  const model = page.waitForResponse((response) => response.url().endsWith('/models/trevvos-citizen.glb') && response.ok())
  await page.goto('/')
  await expect(page.getByRole('status', { name: 'Estado do mapa' })).toHaveText('Mapa carregado', { timeout: 30_000 })
  await page.getByText('Visão 2D / 3D', { exact: true }).click()
  await expect(page.getByRole('status', { name: 'Estado do personagem' })).toHaveText('Personagem pronto · 1,75 m', { timeout: 20_000 })
  expect((await model).request().url()).toContain('127.0.0.1:5182/models/')
  await page.getByRole('button', { name: 'Centralizar personagem' }).click()
  await expect(page.getByLabel('Zoom do mapa')).toHaveText('21.5')
  await expect(page.getByLabel('Posição do mapa')).toContainText('-27.5975')
  await expect(page.getByRole('button', { name: 'Edifícios 3D' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('status', { name: 'Solo do personagem' })).toContainText('base plana')
  await page.getByText('Visão 2D / 3D', { exact: true }).click()
  const flat = testInfo.outputPath('character-flat-desktop.png')
  await page.screenshot({ path: flat })
  await testInfo.attach('Personagem sobre mapa real', { path: flat, contentType: 'image/png' })
  await page.getByText('Visão 2D / 3D', { exact: true }).click()
  await page.getByRole('checkbox', { name: 'Relevo experimental' }).check()
  await expect(page.getByRole('status', { name: 'Estado do relevo' })).toContainText('Relevo ativo', { timeout: 25_000 })
  await expect(page.getByRole('status', { name: 'Solo do personagem' })).toContainText('Pés no DEM', { timeout: 10_000 })
  await page.getByText('Visão 2D / 3D', { exact: true }).click()
  const terrain = testInfo.outputPath('character-terrain-desktop.png')
  await page.screenshot({ path: terrain })
  await testInfo.attach('Personagem sobre relevo real', { path: terrain, contentType: 'image/png' })
  await page.getByText('Visão 2D / 3D', { exact: true }).click()
  await page.getByRole('button', { name: 'Mapa 2D' }).click()
  await expect(page.getByLabel('Inclinação atual')).toHaveText('0°')
  await expect(page.getByRole('status', { name: 'Solo do personagem' })).toContainText('base plana')
  await expect(page.locator('canvas')).toHaveCount(1)
  expect(errors).toEqual([])
})

test('falha do GLB oferece retry sem reiniciar mapa, câmera ou modos', async ({ page }) => {
  await page.route('**/models/trevvos-citizen.glb', (route) => route.fulfill({ status: 404, body: 'not found' }))
  await page.goto('/')
  await expect(page.getByRole('status', { name: 'Estado do mapa' })).toHaveText('Mapa carregado', { timeout: 30_000 })
  await page.getByText('Visão 2D / 3D', { exact: true }).click()
  await expect(page.getByRole('status', { name: 'Estado do personagem' })).toContainText('Personagem indisponível')
  await expect(page.getByRole('button', { name: 'Centralizar personagem' })).toBeDisabled()
  await page.getByRole('button', { name: 'Edifícios 3D' }).click()
  await expect(page.getByLabel('Zoom do mapa')).toHaveText('16.0')
  await page.unroute('**/models/trevvos-citizen.glb')
  await page.getByRole('button', { name: 'Recarregar personagem' }).click()
  await expect(page.getByRole('status', { name: 'Estado do personagem' })).toContainText('Personagem pronto', { timeout: 20_000 })
  await expect(page.getByLabel('Zoom do mapa')).toHaveText('16.0')
  await expect(page.getByRole('button', { name: 'Edifícios 3D' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('canvas')).toHaveCount(1)
})

test.describe('personagem no perfil móvel', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
  test('inspeciona modelo e registra desempenho móvel durante órbita da câmera', async ({ page }, testInfo) => {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    await cdp.send('Performance.enable')
    await page.goto('/')
    await expect(page.getByRole('status', { name: 'Estado do mapa' })).toHaveText('Mapa carregado', { timeout: 30_000 })
    await page.getByText('Visão 2D / 3D', { exact: true }).click()
    await expect(page.getByRole('status', { name: 'Estado do personagem' })).toContainText('Personagem pronto', { timeout: 20_000 })
    await page.getByRole('button', { name: 'Centralizar personagem' }).click()
    await expect(page.getByLabel('Zoom do mapa')).toHaveText('21.5')
    await expect(page.locator('details.map-experiment')).not.toHaveAttribute('open')
    const screenshot = testInfo.outputPath('character-mobile.png')
    await page.screenshot({ path: screenshot })
    await testInfo.attach('Personagem mobile', { path: screenshot, contentType: 'image/png' })

    async function sampleOrbit() {
      const initialBearing = await page.getByLabel('Rotação do mapa').textContent()
      const [samples] = await Promise.all([
        page.evaluate(() => new Promise<number[]>((resolve) => {
          const samples: number[] = []
          const start = performance.now()
          let previous = start
          function frame(now: number) {
            samples.push(now - previous)
            previous = now
            if (now - start < 1600) requestAnimationFrame(frame)
            else resolve(samples)
          }
          requestAnimationFrame(frame)
        })),
        (async () => {
          const canvas = page.locator('canvas.maplibregl-canvas')
          await canvas.focus()
          for (let step = 0; step < 5; step++) {
            const previous = await page.getByLabel('Rotação do mapa').textContent()
            await page.keyboard.press('Shift+ArrowRight')
            await expect(page.getByLabel('Rotação do mapa')).not.toHaveText(previous ?? '')
          }
        })(),
      ])
      await expect(page.getByLabel('Rotação do mapa')).not.toHaveText(initialBearing ?? '')
      const sorted = samples.slice(1).sort((a, b) => a - b)
      return { samples: sorted.length, medianIntervalMs: sorted[Math.floor(sorted.length * 0.5)],
        p95IntervalMs: sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] }
    }
    const withCharacter = await sampleOrbit()
    await expect(page.getByLabel('Posição do mapa')).toContainText('-27.5975')
    await expect(page.locator('canvas')).toHaveCount(1)
    const metrics = await cdp.send('Performance.getMetrics')
    const heap = metrics.metrics.find((metric: { name: string; value: number }) => metric.name === 'JSHeapUsedSize')?.value
    const report = { environment: 'Chromium/Windows, viewport 390x844, DPR 3, CPU 4x; GPU de celular não simulada',
      metric: 'Intervalos rAF durante órbita da câmera; não FPS do renderer',
      withCharacter, jsHeapBytes: heap, modelBytes: 54808, meshes: 17,
      note: 'Cena estática, sem loop de animação contínuo. Medida inclui mapa, edifícios e modelo; DEM desligado.' }
    const path = testInfo.outputPath('character-performance.json')
    await writeFile(path, JSON.stringify(report, null, 2))
    await testInfo.attach('Desempenho do personagem', { path, contentType: 'application/json' })
    console.log(JSON.stringify(report))
  })
})
