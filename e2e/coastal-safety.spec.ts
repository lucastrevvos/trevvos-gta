import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import {
  onLand,
  type CoastalMask
} from '../src/features/graphics-lab/coast'

test.use({
  launchOptions: {
    args:
      process.platform === 'win32'
        ? ['--use-angle=d3d11', '--enable-gpu']
        : []
  }
})

test('native coast blocks water, preserves session through effect changes and fails closed on missing mask', async ({
  page
}, info) => {
  test.setTimeout(120000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const mask = JSON.parse(
    await readFile('public/data/graphics-lab/coastal/mask.json', 'utf8')
  ) as CoastalMask
  await page.goto('/graphics-lab?coast=pilot&view=coast&clock=paused')
  await expect(page.locator('.lab-status')).toContainText(
    'Cenário pronto',
    { timeout: 60000 }
  )
  await page.getByRole('button', { name: 'Explorar cenário' }).click()
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  try {
    await expect(page.getByLabel('Estado da exploração')).toContainText(
      'água',
      { timeout: 30000 }
    )
    await page.waitForTimeout(1000)
  } finally {
    await page.keyboard.up('w')
    await page.keyboard.up('Shift')
  }
  const position = () =>
    page.getByLabel('Posição local do jogador').textContent()
  const p = (await position())!.split('/').map(Number)
  expect(p.every(Number.isFinite)).toBe(true)
  expect(onLand(mask, { x: p[0], z: p[2] })).toBe(true)
  expect(p[2]).toBeLessThan(-1210)
  await page.screenshot({ path: info.outputPath('water-guard.png') })
  await page.locator('.lab-settings>summary').click()
  const stopped = await position()
  await page.getByRole('checkbox', { name: 'Ondulações do mar' }).uncheck()
  await page.getByLabel('Qualidade gráfica').selectOption('low')
  await page.getByLabel('Clima simulado').selectOption('rain')
  await page.waitForTimeout(1000)
  expect(await position()).toBe(stopped)
  await expect(page.locator('canvas')).toHaveCount(1)
  expect(errors).toEqual([])
  await page.route('**/data/graphics-lab/coastal/mask.json', (r) =>
    r.fulfill({ status: 503, body: 'unavailable' })
  )
  await page.reload()
  await expect(page.getByRole('alert')).toContainText(
    'Não foi possível preparar',
    { timeout: 60000 }
  )
  await page.unroute('**/data/graphics-lab/coastal/mask.json')
  await page
    .getByRole('button', { name: 'Recarregar Graphics Lab' })
    .click()
  await expect(page.locator('.lab-status')).toContainText(
    'Cenário pronto',
    { timeout: 60000 }
  )
  await expect(page.locator('canvas')).toHaveCount(1)
})
