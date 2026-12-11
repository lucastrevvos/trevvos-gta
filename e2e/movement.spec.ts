import { expect, test, type Page } from '@playwright/test'
import { writeFile } from 'node:fs/promises'

test.use({ video: { mode: 'on', size: { width: 960, height: 600 } } })

async function activate(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('status', { name: 'Estado do mapa' })).toHaveText('Mapa carregado', { timeout: 30_000 })
  await page.getByText('Visão 2D / 3D', { exact: true }).click()
  await expect(page.getByRole('status', { name: 'Estado do personagem' })).toContainText('Personagem pronto', { timeout: 20_000 })
  await page.getByRole('button', { name: 'Controlar personagem' }).click()
  await expect(page.getByRole('status', { name: 'Estado do movimento' })).toContainText('Controle do personagem ativo')
  await expect(page.locator('canvas')).toBeFocused()
  await expect(page.getByLabel('Zoom do mapa')).toHaveText('21.2')
  await page.waitForTimeout(1200) // Convergência do enquadramento antes de medir caminhada.
}
async function position(page: Page) {
  const [latitude, longitude] = (await page.getByLabel('Posição do personagem').innerText()).split(' / ').map(Number)
  return { latitude, longitude }
}
function distance(a: Awaited<ReturnType<typeof position>>, b: Awaited<ReturnType<typeof position>>) {
  const r = Math.PI / 180
  const h = Math.sin((b.latitude - a.latitude) * r / 2) ** 2 + Math.cos(a.latitude * r) * Math.cos(b.latitude * r) * Math.sin((b.longitude - a.longitude) * r / 2) ** 2
  return 2 * 6371008.8 * Math.asin(Math.sqrt(h))
}
async function walk(page: Page, keys: string[], duration: number) {
  const start = await position(page)
  for (const key of keys) await page.keyboard.down(key)
  await expect(page.getByRole('status', { name: 'Estado do movimento' })).toContainText('Caminhando')
  await page.waitForTimeout(duration)
  for (const key of keys) await page.keyboard.up(key)
  await expect(page.getByRole('status', { name: 'Estado do movimento' })).toContainText('Parado')
  return distance(start, await position(page))
}

test.describe('movimentação gravada', () => {
  test('WASD/setas, diagonais, pausa, navegação e caminhada sobre DEM', async ({ page }, testInfo) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => { if (message.type() === 'error' && /THREE|WebGL|shader/i.test(message.text())) errors.push(message.text()) })
    await activate(page)
    const bearing = Number((await page.getByLabel('Rotação do mapa').innerText()).replace('°', ''))
    const straight = await walk(page, ['w'], 1600)
    expect(straight).toBeGreaterThan(1.5)
    expect(straight).toBeLessThan(3.4)
    const heading = Number((await page.getByLabel('Direção do personagem').innerText()).match(/(-?\d+)°/)?.[1])
    expect(Math.abs(((heading - bearing + 540) % 360) - 180)).toBeLessThanOrEqual(2)
    const diagonal = await walk(page, ['ArrowUp', 'ArrowRight'], 1600)
    expect(diagonal / straight).toBeGreaterThan(0.8)
    expect(diagonal / straight).toBeLessThan(1.2)
    await page.keyboard.down('a')
    await page.waitForTimeout(350)
    await page.screenshot({ path: testInfo.outputPath('walking-desktop.png') })
    await page.evaluate(() => window.dispatchEvent(new Event('blur')))
    await expect(page.getByRole('status', { name: 'Estado do movimento' })).toContainText('Parado')
    const stopped = await position(page)
    await page.waitForTimeout(500)
    expect(await position(page)).toEqual(stopped)
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await page.keyboard.up('a')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('status', { name: 'Estado do movimento' })).toContainText('Navegação do mapa')
    const mapPosition = await page.getByLabel('Posição do mapa').innerText()
    await page.keyboard.press('ArrowRight')
    await expect(page.getByLabel('Posição do mapa')).not.toHaveText(mapPosition)
    expect(await position(page)).toEqual(stopped)

    await page.getByText('Visão 2D / 3D', { exact: true }).click()
    await page.getByRole('checkbox', { name: 'Relevo experimental' }).check()
    await expect(page.getByRole('status', { name: 'Solo do personagem' })).toContainText('Pés no DEM', { timeout: 25_000 })
    await page.getByRole('button', { name: 'Controlar personagem' }).click()
    await walk(page, ['s'], 1000)
    await page.getByText('Visão 2D / 3D', { exact: true }).click()
    await expect(page.getByRole('status', { name: 'Solo do personagem' })).toContainText('Pés no DEM')
    await page.getByText('Visão 2D / 3D', { exact: true }).click()
    await page.screenshot({ path: testInfo.outputPath('walking-terrain.png') })
    await page.locator('canvas').focus()
    await page.keyboard.press('Escape')
    await page.getByText('Visão 2D / 3D', { exact: true }).click()
    await page.getByRole('button', { name: 'Mapa 2D' }).click()
    await expect(page.getByLabel('Inclinação atual')).toHaveText('0°')
    await expect(page.locator('canvas')).toHaveCount(1)
    expect(errors).toEqual([])
    console.log(JSON.stringify({ straightMeters: straight, diagonalMeters: diagonal, recorded: await page.video()?.path() }))
  })
})

test.describe('movimento móvel emulado', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
  test('mantém personagem visível e mede caminhada/idle com CPU 4×', async ({ page }, testInfo) => {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    await cdp.send('Performance.enable')
    await activate(page)
    await page.keyboard.down('w')
    const intervals = await page.evaluate(() => new Promise<number[]>((resolve) => {
      const values: number[] = []
      const start = performance.now()
      let previous = start
      function frame(now: number) {
        values.push(now - previous); previous = now
        if (now - start < 2500) requestAnimationFrame(frame)
        else resolve(values.slice(1).sort((a, b) => a - b))
      }
      requestAnimationFrame(frame)
    }))
    await expect(page.getByRole('status', { name: 'Estado do movimento' })).toContainText('Caminhando')
    await page.screenshot({ path: testInfo.outputPath('walking-mobile.png') })
    await page.keyboard.up('w')
    await expect(page.getByRole('status', { name: 'Estado do movimento' })).toContainText('Parado')
    const stopped = await position(page)
    const before = await cdp.send('Performance.getMetrics')
    await page.waitForTimeout(1200)
    expect(await position(page)).toEqual(stopped)
    const after = await cdp.send('Performance.getMetrics')
    const metric = (values: { name: string; value: number }[], name: string) => values.find((value) => value.name === name)?.value ?? 0
    const report = { environment: 'Chromium/Windows 390x844 DPR3 CPU4x; teclado emulado, não celular físico',
      samples: intervals.length, medianIntervalMs: intervals[Math.floor(intervals.length * 0.5)],
      p95IntervalMs: intervals[Math.floor(intervals.length * 0.95)],
      idleTaskSeconds: metric(after.metrics, 'TaskDuration') - metric(before.metrics, 'TaskDuration'),
      jsHeapBytes: metric(after.metrics, 'JSHeapUsedSize'), modelBytes: 54808, meshes: 17,
      note: 'rAF da página durante caminhada, não FPS/GPU; idle 1,2 s, sem RAF do controlador; DEM desligado' }
    await writeFile(testInfo.outputPath('movement-performance.json'), JSON.stringify(report, null, 2))
    console.log(JSON.stringify(report))
  })
})
