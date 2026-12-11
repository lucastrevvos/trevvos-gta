import { expect, test } from '@playwright/test'

declare global {
  interface Window {
    __gpsRequests: { requests: number }
  }
}

test('renderiza ruas reais, ocupa a tela e permite zoom, pan e rotação sem GPS', async ({ page }, testInfo) => {
  const pageErrors: string[] = []
  const successfulTiles: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  page.on('response', (response) => {
    if (response.ok() && /\/planet\/.+\.pbf$/.test(response.url())) successfulTiles.push(response.url())
  })
  await page.addInitScript(() => {
    const state = { requests: 0 }
    Object.defineProperty(window, '__gpsRequests', { value: state })
    navigator.geolocation.getCurrentPosition = () => { state.requests++ }
    navigator.geolocation.watchPosition = () => { state.requests++; return 0 }
  })

  await page.goto('/')
  await expect(page.getByRole('status', { name: 'Estado do mapa' })).toHaveText('Mapa carregado', { timeout: 30_000 })
  await expect(page.getByRole('heading', { name: 'Florianópolis' })).toBeVisible()
  const canvas = page.locator('canvas.maplibregl-canvas')
  await expect(canvas).toHaveCount(1)
  const bounds = await canvas.boundingBox()
  if (!bounds) throw new Error('Canvas do mapa indisponível')
  expect(bounds).toMatchObject({ x: 0, y: 0, width: 1280, height: 800 })
  expect(successfulTiles.length).toBeGreaterThan(0)
  await expect(page.getByRole('link', { name: '© OpenStreetMap contributors' })).toBeVisible()
  await expect(page.getByRole('link', { name: '© OpenMapTiles' })).toBeVisible()

  const zoom = page.getByLabel('Zoom do mapa')
  const initialZoom = await zoom.textContent()
  await page.getByRole('button', { name: 'Aproximar', exact: true }).click()
  await expect(zoom).not.toHaveText(initialZoom ?? '')
  await page.getByRole('button', { name: 'Afastar', exact: true }).click()
  await expect(zoom).toHaveText(initialZoom ?? '')

  const position = page.getByLabel('Posição do mapa')
  const initialPosition = await position.textContent()
  await page.mouse.move(bounds.width * 0.6, bounds.height * 0.5)
  await page.mouse.down()
  await page.mouse.move(bounds.width * 0.7, bounds.height * 0.55, { steps: 12 })
  await page.mouse.up()
  await expect(position).not.toHaveText(initialPosition ?? '')

  const bearing = page.getByLabel('Rotação do mapa')
  const initialBearing = await bearing.textContent()
  await canvas.focus()
  await page.keyboard.press('Shift+ArrowRight')
  await expect(bearing).not.toHaveText(initialBearing ?? '')
  await page.getByRole('button', { name: 'Restaurar norte' }).click()
  await expect(bearing).toHaveText('0°')
  expect(await page.evaluate(() => window.__gpsRequests.requests)).toBe(0)
  expect(pageErrors).toEqual([])
  const screenshot = testInfo.outputPath('map-desktop.png')
  await page.screenshot({ path: screenshot })
  await testInfo.attach('Mapa desktop', { path: screenshot, contentType: 'image/png' })
})

test('mostra falha de rede e recupera com uma única instância no celular', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('https://tiles.openfreemap.org/**', (route) => route.abort())
  await page.goto('/')
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByRole('link', { name: '© OpenStreetMap contributors' })).toBeVisible()
  await page.unroute('https://tiles.openfreemap.org/**')
  await page.getByRole('button', { name: 'Tentar novamente' }).click()
  await expect(page.getByRole('status', { name: 'Estado do mapa' })).toHaveText('Mapa carregado', { timeout: 30_000 })
  await expect(page.locator('canvas.maplibregl-canvas')).toHaveCount(1)
  const bounds = await page.locator('canvas.maplibregl-canvas').boundingBox()
  expect(bounds).toMatchObject({ width: 390, height: 844 })
  await expect(page.getByRole('button', { name: 'Aproximar', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  const screenshot = testInfo.outputPath('map-mobile.png')
  await page.screenshot({ path: screenshot })
  await testInfo.attach('Mapa mobile', { path: screenshot, contentType: 'image/png' })
})

test('apresenta feedback e preserva atribuição quando WebGL está indisponível', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (this: HTMLCanvasElement, type: string, ...options: unknown[]) {
        if (type.startsWith('webgl') || type === 'experimental-webgl') return null
        return Reflect.apply(original, this, [type, ...options])
      },
    })
  })
  await page.goto('/')
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeEnabled()
  await expect(page.getByRole('link', { name: '© OpenStreetMap contributors' })).toBeVisible()
  await expect(page.locator('canvas')).toHaveCount(0)
})
