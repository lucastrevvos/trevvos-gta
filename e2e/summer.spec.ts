import { expect, test } from '@playwright/test'
import { writeFile } from 'node:fs/promises'

test.use({
  launchOptions: {
    args:
      process.platform === 'win32'
        ? ['--use-angle=d3d11', '--enable-gpu']
        : []
  },
  video: { mode: 'on', size: { width: 960, height: 600 } }
})

test('summer is walkable, preserves the kiosk collision and returns to the conventional experience', async ({
  page
}, info) => {
  test.setTimeout(90000)
  const errors: string[] = [],
    external: string[] = [],
    rows: unknown[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('request', (r) => {
    if (
      new URL(r.url()).origin !== new URL(info.project.use.baseURL!).origin
    )
      external.push(r.url())
  })
  await page.goto(
    '/graphics-lab?art=summer&view=newsstand&clock=paused&hour=14&weather=clear'
  )
  await expect(
    page.getByRole('heading', { name: 'Summer Floripa' })
  ).toBeVisible()
  for (const art of ['summer', 'default']) {
    await expect(page.locator('.lab-status')).toContainText(
      'Cenário pronto',
      { timeout: 30000 }
    )
    await page.getByRole('button', { name: 'Explorar cenário' }).click()
    const position = () =>
      page.getByLabel('Posição local do jogador').textContent()
    const before = await position()
    await page.keyboard.down('w')
    try {
      await expect(
        page.getByRole('status', { name: 'Estado da exploração' })
      ).toContainText('Banca Praça XV', { timeout: 15000 })
    } finally {
      await page.keyboard.up('w')
    }
    await expect(page.getByLabel('Velocidade efetiva no Lab')).toHaveText(
      '0.000'
    )
    expect(await position()).not.toBe(before)
    rows.push({
      art,
      before,
      collisionPosition: await position(),
      streaming: await page.getByLabel('Streaming geográfico').textContent()
    })
    if (art === 'summer') {
      await page.keyboard.down('s')
      await page.waitForTimeout(1600)
      await page.keyboard.up('s')
      await page.keyboard.down('a')
      await page.waitForTimeout(1000)
      await page.keyboard.up('a')
      await page.mouse.move(680, 400)
      await page.mouse.down()
      await page.mouse.move(900, 345, { steps: 45 })
      await page.mouse.up()
      await page.keyboard.down('d')
      await page.waitForTimeout(1000)
      await page.keyboard.up('d')
      await page.mouse.move(900, 345)
      await page.mouse.down()
      await page.mouse.move(680, 400, { steps: 45 })
      await page.mouse.up()
      await page.waitForTimeout(800)
      await expect(page.locator('canvas')).toHaveCount(1)
      expect(
        Number(await page.getByLabel('Regiões residentes').textContent())
      ).toBeLessThanOrEqual(6)
      await page.getByRole('link', { name: 'Versão convencional' }).click()
      await expect(
        page.getByRole('heading', { name: 'Centro Histórico' })
      ).toBeVisible()
    }
  }
  expect(errors).toEqual([])
  expect(external).toEqual([])
  await writeFile(
    info.outputPath('summer-inspection.json'),
    JSON.stringify({ rows, errors, external }, null, 2) + '\n'
  )
})
