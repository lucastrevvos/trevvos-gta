import { expect, test } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })
test('first art renders native WebGL and keeps mapped inspection accessible', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto('/praca-xv-v2/preview')
  await expect(page.getByRole('heading', { name: 'Summer Floripa · primeiro estudo gráfico' })).toBeVisible()
  const canvas = page.getByLabel('Terreno tridimensional da Praça XV')
  await expect(canvas).toBeVisible({timeout: 30000})
  await expect(page.getByRole('alert')).toHaveCount(0)
  await mkdir('test-results/v2-first-art', { recursive: true })
  await canvas.screenshot({ path: 'test-results/v2-first-art/figueira-perspective.png' })
  await page.getByRole('button', { name: 'Vista superior' }).click()
  await canvas.screenshot({ path: 'test-results/v2-first-art/overview.png' })
  const vegetation = page.getByRole('checkbox', { name: /Mostrar vegetação cadastrada/ })
  await vegetation.uncheck()
  await canvas.screenshot({ path: 'test-results/v2-first-art/overview-baseline.png' })
  await vegetation.check()
  await page.getByRole('checkbox', { name: 'Mostrar referências OSM' }).check()
  await page.getByLabel('Elemento', { exact: true }).selectOption('node/5711754286')
  await expect(page.getByLabel('Cota consultada')).toBeVisible()
  await page.getByRole('button', { name: 'Perspectiva' }).click()
  await canvas.screenshot({ path: 'test-results/v2-first-art/geographic-inspection.png' })
  expect(errors).toEqual([])
})
