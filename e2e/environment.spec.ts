import { expect, test, type Page } from '@playwright/test'
import { writeFile } from 'node:fs/promises'

test.use({
  launchOptions: {
    args:
      process.platform === 'win32'
        ? ['--use-angle=d3d11', '--enable-gpu']
        : []
  },
  video: { mode: 'on', size: { width: 960, height: 600 } },
  trace: 'off'
})
async function ready(page: Page, query = '') {
  await page.goto(`/graphics-lab?clock=paused${query}`)
  await expect(page.locator('.lab-status')).toContainText(
    'Cenário pronto',
    { timeout: 30000 }
  )
}
async function settings(page: Page) {
  if (!(await page.locator('.lab-settings').getAttribute('open'))) {
    // boolean HTML attribute is an empty string when open
    if (
      !(await page
        .locator('.lab-settings')
        .evaluate((e) => (e as HTMLDetailsElement).open))
    )
      await page.locator('.lab-settings>summary').click()
  }
}
async function inspectSky(page: Page) {
  await page.mouse.move(800, 430)
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(520, 230, { steps: 12 })
  await page.mouse.up({ button: 'right' })
  await page.waitForTimeout(700)
}
test('simulated controls preserve mounted player, parked bicycle, session and local-only conditions', async ({
  page
}, info) => {
  test.setTimeout(100000)
  const errors: string[] = [],
    requests: string[] = []
  let navigations = 0
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('framenavigated', (f) => {
    if (f === page.mainFrame()) navigations++
  })
  page.on('request', (r) => requests.push(r.url()))
  await ready(page)
  const canvas = await page.locator('canvas').elementHandle()
  await page.getByRole('button', { name: 'Explorar cenário' }).click()
  await page.keyboard.press('e')
  await expect(page.getByLabel('Modo de transporte')).toHaveText(
    'Bicicleta'
  )
  await page.keyboard.down('w')
  await page.waitForTimeout(800)
  await page.keyboard.up('w')
  await page.keyboard.down('s')
  await page.waitForTimeout(700)
  await page.keyboard.up('s')
  const position = await page
      .getByLabel('Posição local do jogador')
      .textContent(),
    bike = await page.getByLabel('Posição da bicicleta').textContent()
  await inspectSky(page)
  await settings(page)
  await page
    .getByRole('button', { name: 'Pôr do sol', exact: true })
    .click()
  await expect(page.getByLabel('Relógio virtual')).toHaveText('17:30', {
    timeout: 18000
  })
  await page.locator('.lab-settings>summary').click()
  await page.waitForTimeout(500)
  await settings(page)
  await page.getByRole('button', { name: 'Noite', exact: true }).click()
  await expect(page.getByLabel('Relógio virtual')).toHaveText('22:00', {
    timeout: 18000
  })
  await page.getByLabel('Clima simulado').selectOption('rain')
  await expect(page.getByLabel('Recursos ambientais')).toContainText(
    /^25[0-6] gotas/,
    { timeout: 16000 }
  )
  expect(
    await page.getByLabel('Posição local do jogador').textContent()
  ).toBe(position)
  expect(await page.getByLabel('Posição da bicicleta').textContent()).toBe(
    bike
  )
  await expect(page.getByLabel('Modo de transporte')).toHaveText(
    'Bicicleta'
  )
  expect(await canvas!.evaluate((e) => e.isConnected)).toBe(true)
  await page
    .getByLabel('Velocidade do relógio', { exact: true })
    .fill('600')
  await page.getByRole('checkbox', { name: 'Pausar relógio' }).uncheck()
  await expect(page.getByLabel('Relógio virtual')).not.toHaveText('22:00')
  await page.getByRole('checkbox', { name: 'Pausar relógio' }).check()
  await page.getByLabel('Selecionar horário').fill('08:00')
  await expect(page.getByLabel('Relógio virtual')).toHaveText('08:00', {
    timeout: 18000
  })
  await page.locator('.lab-settings>summary').click()
  await page.getByRole('button', { name: 'Explorar cenário' }).click()
  await page.keyboard.down('w')
  await page.waitForTimeout(1500)
  await page.keyboard.up('w')
  await page.keyboard.press('e')
  await expect(page.getByLabel('Modo de transporte')).toHaveText('A pé', {
    timeout: 5000
  })
  expect(navigations).toBe(1)
  expect(errors).toEqual([])
  expect(
    requests.filter(
      (u) =>
        ['http:', 'https:'].includes(new URL(u).protocol) &&
        new URL(u).origin !== new URL(page.url()).origin
    )
  ).toEqual([])
  expect(
    requests.filter((u) => /\/(regions|coastal)\/0_0\.json$/.test(u))
  ).toHaveLength(1)
  await writeFile(
    info.outputPath('environment-integration.json'),
    JSON.stringify(
      {
        errors,
        navigations,
        regionRequests: requests.filter((u) => u.includes('/regions/')),
        beforePosition: position,
        finalPosition: await page
          .getByLabel('Posição local do jogador')
          .textContent(),
        originalCanvasConnected: await canvas!.evaluate(
          (e) => e.isConnected
        )
      },
      null,
      2
    )
  )
})

test('comparable environmental views and bounded profile/effect resources', async ({
  page
}, info) => {
  test.setTimeout(90000)
  const metrics: unknown[] = []
  for (const [name, hour, weather] of [
    ['day', 14, 'clear'],
    ['sunset', 17.5, 'clear'],
    ['night', 22, 'clear'],
    ['rain', 14, 'rain']
  ] as const) {
    await ready(page, `&hour=${hour}&weather=${weather}`)
    await inspectSky(page)
    await page.waitForTimeout(1800)
    await expect(page.getByLabel('Relógio virtual')).toHaveText(
      hour === 17.5 ? '17:30' : `${hour}:00`
    )
    await page.screenshot({ path: info.outputPath(`${name}.png`) })
    metrics.push({
      name,
      position: await page
        .getByLabel('Posição local do jogador')
        .textContent(),
      calls: await page.getByLabel('Draw calls do Lab').textContent(),
      resources: await page.getByLabel('Recursos ambientais').textContent()
    })
  }
  await settings(page)
  await page.getByLabel('Qualidade gráfica').selectOption('low')
  await expect(page.getByLabel('Recursos ambientais')).toContainText(
    '64 gotas · 0 luzes'
  )
  await page.getByLabel('Qualidade gráfica').selectOption('high')
  await expect(page.getByLabel('Recursos ambientais')).toContainText(
    '512 gotas · 2 luzes'
  )
  await page
    .getByRole('checkbox', { name: 'Efeitos de chuva e piso molhado' })
    .uncheck()
  await expect(page.getByLabel('Recursos ambientais')).toContainText(
    '0 gotas'
  )
  await expect(page.locator('canvas')).toHaveCount(1)
  await writeFile(
    info.outputPath('environment-views.json'),
    JSON.stringify(metrics, null, 2)
  )
})
test('static lighting reference keeps original avatar and disables environment editing', async ({
  page
}) => {
  await ready(page, '&environment=reference&streaming=off&avatar=original')
  await settings(page)
  await expect(
    page.getByRole('button', { name: 'Noite', exact: true })
  ).toBeDisabled()
  await expect(page.getByLabel('Recursos ambientais')).toContainText(
    '0 gotas · 0 luzes'
  )
  await expect(
    page.getByLabel('Visual do personagem', { exact: true })
  ).toContainText('Personagem original')
})
