import { expect, test } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { walkCorridor } from './streaming-driver'

test.use({
  launchOptions: {
    args:
      process.platform === 'win32'
        ? ['--use-angle=d3d11', '--enable-gpu']
        : []
  },
  video: { mode: 'on', size: { width: 960, height: 600 } }
})
test('two continuous Praça XV–Mercado round trips stream bounded regions without reload or retained growth', async ({
  page
}, info) => {
  test.setTimeout(600000)
  const errors: string[] = [],
    requests: string[] = [],
    rows: unknown[] = []
  let navigations = 0
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('framenavigated', (f) => {
    if (f === page.mainFrame()) navigations++
  })
  page.on('request', (r) => {
    if (/\/data\/graphics-lab\/(regions|coastal)\//.test(r.url()))
      requests.push(r.url())
  })
  await page.goto('/graphics-lab')
  await expect(page.locator('.lab-status')).toContainText(
    'Cenário pronto',
    { timeout: 30000 }
  )
  await page.getByRole('button', { name: 'Explorar cenário' }).click()
  await page.waitForTimeout(3500)
  const read = async (name: string) =>
    Number(await page.getByLabel(name).textContent())
  const resources: number[] = []
  for (let cycle = 0; cycle < 2; cycle++) {
    await walkCorridor(page, async (name) => {
      const resident = await read('Regiões residentes')
      expect(resident).toBeGreaterThan(0)
      expect(resident).toBeLessThanOrEqual(6)
      await expect(page.locator('canvas')).toHaveCount(1)
      rows.push({
        cycle,
        name,
        resident,
        unloaded: await read('Regiões descarregadas'),
        streaming: await page
          .getByLabel('Streaming geográfico')
          .textContent(),
        position: await page
          .getByLabel('Posição local do jogador')
          .textContent()
      })
      await page.screenshot({
        path: info.outputPath(`cycle-${cycle}-${name}.png`)
      })
    })
    await page.waitForTimeout(2000)
    const text = (await page
      .getByLabel('Streaming geográfico')
      .textContent())!
    resources.push(Number(text.match(/Recursos estimados: ([\d.]+)/)![1]))
    expect(await read('Regiões descarregadas')).toBeGreaterThan(
      cycle * 5 + 3
    )
  }
  expect(resources[1]).toBeLessThanOrEqual(resources[0] + 2)
  expect(navigations).toBe(1)
  expect(errors).toEqual([])
  expect(
    new Set(requests.filter((u) => !u.endsWith('/catalog.json'))).size
  ).toBeGreaterThan(6)
  await writeFile(
    info.outputPath('streaming-cycles.json'),
    JSON.stringify(
      { rows, resources, requests, navigations, errors },
      null,
      2
    )
  )
})

test('failed neighbor stays physically closed, retry opens it without teleport or page reload', async ({
  page
}, info) => {
  test.setTimeout(300000)
  let failures = 0,
    retried = false
  const pattern = '**/data/graphics-lab/*/-1_0.json'
  await page.route(pattern, (route) => {
    failures++
    return route.fulfill({ status: 503, body: 'unavailable' })
  })
  await page.goto('/graphics-lab')
  await expect(page.locator('.lab-status')).toContainText(
    'Cenário pronto',
    { timeout: 30000 }
  )
  await page.locator('.lab-settings>summary').click()
  await page
    .getByRole('button', { name: 'Ativar áudio', exact: true })
    .click()
  await expect(page.getByLabel('Estado do áudio')).toHaveText('Ativo')
  await expect
    .poll(
      async () =>
        Number(await page.getByLabel('NPCs ativos').textContent()),
      { timeout: 20000 }
    )
    .toBeGreaterThan(0)
  await page.locator('.lab-settings>summary').click()
  await page.getByRole('button', { name: 'Explorar cenário' }).click()
  await walkCorridor(page, async () => {}, {
    short: true,
    onBlocked: async () => {
      expect(retried).toBe(false)
      retried = true
      const before = (await page
        .getByLabel('Posição local do jogador')
        .textContent())!
        .split('/')
        .map(Number)
      expect(before[0]).toBeGreaterThan(-128)
      await page.waitForTimeout(500)
      const stopped = (await page
        .getByLabel('Posição local do jogador')
        .textContent())!
        .split('/')
        .map(Number)
      expect(stopped[0]).toBeGreaterThan(-128)
      await page.screenshot({
        path: info.outputPath('closed-unavailable-border.png')
      })
      await page.unroute(pattern)
      await page.locator('.lab-settings>summary').click()
      await page.getByRole('checkbox', { name: 'Pausar relógio' }).check()
      await page.getByRole('button', { name: 'Noite', exact: true }).click()
      await page.getByLabel('Clima simulado').selectOption('rain')
      await expect(page.getByLabel('Relógio virtual')).toHaveText(
        /^2[12]:/,
        { timeout: 10000 }
      )
      const afterEnvironment = (await page
        .getByLabel('Posição local do jogador')
        .textContent())!
        .split('/')
        .map(Number)
      expect(afterEnvironment[0]).toBeGreaterThan(-128)
      await page
        .getByRole('button', { name: 'Tentar regiões novamente' })
        .click()
      await expect(
        page.getByRole('button', { name: 'Tentar regiões novamente' })
      ).toHaveCount(0, { timeout: 20000 })
      await page.locator('.lab-settings>summary').click()
      await page.getByRole('button', { name: 'Explorar cenário' }).click()
    }
  })
  expect(failures).toBe(1)
  expect(retried).toBe(true)
  await expect(page.getByLabel('Estado do áudio')).toHaveText('Ativo')
  const voices = Number(
    (await page.getByLabel('Diagnóstico do áudio').textContent())?.match(
      /(\d+)\/9 fontes/
    )?.[1]
  )
  expect(voices).toBeGreaterThan(0)
  expect(voices).toBeLessThanOrEqual(9)
  await expect
    .poll(
      async () =>
        Number(await page.getByLabel('NPCs ativos').textContent()),
      { timeout: 15000 }
    )
    .toBeGreaterThan(0)
  expect(
    Number(await page.getByLabel('NPCs ativos').textContent())
  ).toBeLessThanOrEqual(24)
  await expect(page.getByLabel('Diagnóstico dos pedestres')).toContainText(
    /\/ [1-9]\d* retirados/
  )
  await expect(page.locator('canvas')).toHaveCount(1)
})
