import { expect, test } from '@playwright/test'
test.use({
  launchOptions: {
    args:
      process.platform === 'win32'
        ? ['--use-angle=d3d11', '--enable-gpu']
        : []
  },
  trace: 'off'
})

test('pedestrians walk, pause, obey density/weather and coexist with foot/bicycle without session reset', async ({
  page
}) => {
  test.setTimeout(100000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto('/graphics-lab?clock=paused')
  await expect(page.locator('.lab-status')).toContainText(
    'Cenário pronto',
    { timeout: 30000 }
  )
  const active = async () =>
    Number(await page.getByLabel('NPCs ativos').textContent())
  await expect.poll(active, { timeout: 25000 }).toBeGreaterThanOrEqual(4)
  await expect
    .poll(async () =>
      Number(await page.getByLabel('Distância dos pedestres').textContent())
    )
    .toBeGreaterThan(1)
  await expect
    .poll(async () =>
      Number(await page.getByLabel('Pedestres caminhando').textContent())
    )
    .toBeGreaterThan(0)
  expect(await active()).toBeLessThanOrEqual(16)
  const canvas = await page.locator('canvas').elementHandle()
  const position = await page
      .getByLabel('Posição local do jogador')
      .textContent(),
    bike = await page.getByLabel('Posição da bicicleta').textContent()
  await page.locator('.lab-settings>summary').click()
  await page.getByLabel('Habilitar pedestres', { exact: true }).uncheck()
  await expect.poll(active).toBe(0)
  await page
    .getByLabel('Densidade dos pedestres', { exact: true })
    .fill('0.5')
  await page.getByLabel('Habilitar pedestres', { exact: true }).check()
  await expect.poll(active, { timeout: 15000 }).toBeGreaterThan(0)
  await expect(page.getByLabel('População de pedestres')).toContainText(
    'alvo 8'
  )
  expect(
    await page.getByLabel('Posição local do jogador').textContent()
  ).toBe(position)
  expect(await page.getByLabel('Posição da bicicleta').textContent()).toBe(
    bike
  )
  await page.locator('.lab-settings>summary').click()
  await page.getByRole('button', { name: 'Explorar cenário' }).click()
  await page.keyboard.press('e')
  await expect(page.getByLabel('Modo de transporte')).toHaveText(
    'Bicicleta'
  )
  await page.keyboard.down('w')
  await page.waitForTimeout(900)
  await page.keyboard.up('w')
  await page.keyboard.down('s')
  await page.waitForTimeout(1000)
  await page.keyboard.up('s')
  await page.waitForTimeout(600)
  await page.keyboard.press('e')
  await expect(page.getByLabel('Modo de transporte')).toHaveText('A pé')
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  await page.waitForTimeout(900)
  await page.keyboard.up('w')
  await page.keyboard.up('Shift')
  await expect(page.getByLabel('Velocidade efetiva no Lab')).toHaveText(
    '0.000'
  )
  await page.locator('.lab-settings>summary').click()
  const stopped = await page
    .getByLabel('Posição local do jogador')
    .textContent()
  await page.getByRole('button', { name: 'Noite', exact: true }).click()
  await page.getByLabel('Clima simulado').selectOption('rain')
  await expect
    .poll(
      async () =>
        Number(
          (
            await page.getByLabel('População de pedestres').textContent()
          )?.match(/alvo (\d+)/)?.[1]
        ),
      { timeout: 18000 }
    )
    .toBeLessThanOrEqual(2)
  expect(
    await page.getByLabel('Posição local do jogador').textContent()
  ).toBe(stopped)
  expect(await canvas!.evaluate((element) => element.isConnected)).toBe(
    true
  )
  expect(await active()).toBeLessThanOrEqual(24)
  expect(errors).toEqual([])
})

test('NPC model failure/retry and context-loss cleanup preserve world and original fallback', async ({
  page
}) => {
  test.setTimeout(80000)
  const pattern = '**/models/trevvos-citizen.glb'
  await page.route(pattern, (route) => route.abort('failed'))
  await page.goto('/graphics-lab?clock=paused')
  await expect(page.locator('.lab-status')).toContainText(
    'Cenário pronto',
    { timeout: 30000 }
  )
  await page.locator('.lab-settings>summary').click()
  await expect(
    page.getByRole('button', { name: 'Tentar pedestres novamente' })
  ).toBeVisible()
  const position = await page
    .getByLabel('Posição local do jogador')
    .textContent()
  await page.unroute(pattern)
  await page
    .getByRole('button', { name: 'Tentar pedestres novamente' })
    .click()
  await expect
    .poll(
      async () =>
        Number(await page.getByLabel('NPCs ativos').textContent()),
      { timeout: 20000 }
    )
    .toBeGreaterThan(0)
  expect(
    await page.getByLabel('Posição local do jogador').textContent()
  ).toBe(position)
  await page.evaluate(() =>
    document
      .querySelector('canvas')!
      .dispatchEvent(new Event('webglcontextlost', { cancelable: true }))
  )
  await expect(page.locator('.lab-status')).toContainText('indisponível')
  await page
    .getByRole('button', { name: 'Recarregar Graphics Lab' })
    .click()
  await expect(page.locator('.lab-status')).toContainText(
    'Cenário pronto',
    { timeout: 30000 }
  )
  await expect
    .poll(
      async () =>
        Number(await page.getByLabel('NPCs ativos').textContent()),
      { timeout: 20000 }
    )
    .toBeGreaterThan(0)
  await expect(page.locator('canvas')).toHaveCount(1)
})
