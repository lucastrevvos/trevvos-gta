import { expect, test, type Page } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { installStreamProbe } from '../scripts/stream-render-probe.mjs'

test.use({
  baseURL: process.env.TREVVOS_BIKE_ORIGIN ?? 'http://127.0.0.1:5182',
  launchOptions: {
    args:
      process.platform === 'win32'
        ? ['--use-angle=d3d11', '--enable-gpu']
        : []
  },
  video: { mode: 'on', size: { width: 960, height: 600 } },
  trace: 'off'
})
const route: readonly (readonly [number, number])[] = [
  [-7, -4],
  [-47, 2],
  [-60, 8],
  [-118, 89],
  [-166, 58],
  [-240, 39],
  [-332, 16],
  [-365, 5]
]
async function position(page: Page) {
  return (await page.getByLabel('Posição local do jogador').textContent())!
    .split('/')
    .map(Number)
}
async function ride(
  page: Page,
  points: readonly (readonly [number, number])[],
  recover?: () => Promise<void>
) {
  const held = new Set<string>()
  async function key(name: string, down: boolean) {
    if (down && !held.has(name)) {
      held.add(name)
      await page.keyboard.down(name)
    } else if (!down && held.delete(name)) await page.keyboard.up(name)
  }
  try {
    for (const [x, z] of points) {
      const start = Date.now()
      let stuck = Date.now(),
        previous = await position(page)
      while (true) {
        const [px, , pz] = await position(page),
          remaining = Math.hypot(x - px, z - pz)
        if (remaining < 1) break
        const heading =
          (parseFloat(
            (await page.getByLabel('Orientação no Lab').textContent())!
          ) *
            Math.PI) /
          180
        const desired = Math.atan2(x - px, -(z - pz)),
          error = Math.atan2(
            Math.sin(desired - heading),
            Math.cos(desired - heading)
          )
        const speed = Number(
          await page.getByLabel('Velocidade efetiva no Lab').textContent()
        )
        const target = Math.abs(error) > 0.25 || remaining < 12 ? 1.5 : 6
        await key('s', speed > target + 0.15)
        await key('w', speed <= target + 0.15)
        await key('d', error > 0.08)
        await key('a', error < -0.08)
        if (Math.hypot(px - previous[0], pz - previous[2]) > 0.35) {
          stuck = Date.now()
          previous = [px, 0, pz]
        }
        if (
          recover &&
          Date.now() - stuck > 1800 &&
          (
            await page.getByLabel('Estado da exploração').textContent()
          )?.includes('região indisponível')
        ) {
          for (const name of [...held]) await key(name, false)
          await recover()
          stuck = Date.now()
        }
        if (Date.now() - stuck > 9000 || Date.now() - start > 60000)
          throw new Error(
            `Bike route blocked at ${px}/${pz}, goal ${x}/${z}, ${await page.getByLabel('Estado da exploração').textContent()}`
          )
        await page.waitForTimeout(100)
      }
    }
  } finally {
    for (const name of held) await page.keyboard.up(name)
  }
  await page.keyboard.down('s')
  await expect(page.getByLabel('Velocidade efetiva no Lab')).toHaveText(
    '0.000',
    { timeout: 5000 }
  )
  await page.keyboard.up('s')
}
test('bicycle proximity, continuous Praça–Mercado return, parking, blur and bounded streaming', async ({
  page
}, info) => {
  test.setTimeout(600000)
  const errors: string[] = [],
    requests: string[] = [],
    events: unknown[] = []
  let navigations = 0
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('framenavigated', (f) => {
    if (f === page.mainFrame()) navigations++
  })
  page.on('request', (r) => {
    if (r.url().includes('/data/graphics-lab/')) requests.push(r.url())
  })
  // Vite-only observational GPU probe. Production runs still collect HUD/rAF data.
  await page.addInitScript(installStreamProbe)
  await page.route(
    '**/src/features/graphics-lab/session.ts*',
    async (route) => {
      const response = await route.fetch(),
        body = (await response.text())
          .replace(
            /renderer\.outputColorSpace\s*=\s*SRGBColorSpace;?/,
            (m) => `${m};globalThis.__observeStreamRenderer(renderer);`
          )
          .replace(
            /scene\.add\(world\.root\);?/,
            (m) => `${m};globalThis.__streamProbe.world=world;`
          )
      await route.fulfill({ response, body })
    }
  )
  async function mark(name: string) {
    const data = await page.evaluate(() => {
      const value = (label: string) =>
        document.querySelector(`[aria-label="${label}"]`)?.textContent
      const p = (
        globalThis as typeof globalThis & {
          __streamProbe?: {
            cpu: number[]
            gpu: number[]
            frames: number[]
            trace: unknown[]
            longTasks: unknown[]
            gpuSupported?: boolean
          }
        }
      ).__streamProbe
      const stats = (values: number[]) => {
        const s = values.slice().sort((a, b) => a - b)
        return {
          samples: s.length,
          meanMs: s.reduce((a, b) => a + b, 0) / (s.length || 1),
          p95Ms: s[Math.floor(s.length * 0.95)] ?? null,
          maxMs: s.at(-1)
        }
      }
      const result = {
        hud: Object.fromEntries(
          [
            'Modo de transporte',
            'Posição local do jogador',
            'Posição da bicicleta',
            'Distância percorrida no Lab',
            'FPS do Lab',
            'Frame time do Lab',
            'P95 do Lab',
            'CPU física média',
            'CPU física p95',
            'Draw calls do Lab',
            'Triângulos do Lab',
            'Carga inicial do Lab',
            'Heap do Lab',
            'GPU do Lab',
            'Streaming geográfico',
            'Regiões residentes',
            'Regiões descarregadas'
          ].map((n) => [n, value(n)])
        ),
        cpuRender: p?.cpu.length ? stats(p.cpu) : null,
        gpu: p?.gpuSupported ? stats(p.gpu) : null,
        renderIntervals: p?.frames.length ? stats(p.frames) : null,
        trace: p?.trace,
        longTasks: p?.longTasks
      }
      if (p) {
        p.cpu = []
        p.gpu = []
        p.frames = []
        p.trace = []
        p.longTasks = []
      }
      return result
    })
    events.push({ name, ...data })
    console.log(name, JSON.stringify(data.hud))
    await page.screenshot({ path: info.outputPath(`${name}.png`) })
  }
  await page.goto('/graphics-lab')
  await expect(page.locator('.lab-status')).toContainText(
    'Cenário pronto',
    { timeout: 30000 }
  )
  await page.getByRole('button', { name: 'Explorar cenário' }).click()
  await page.waitForTimeout(2500)
  await page.keyboard.down('d')
  await page.waitForTimeout(2000)
  await page.keyboard.up('d')
  await page.keyboard.press('Escape')
  await page.keyboard.press('e')
  await expect(page.getByLabel('Modo de transporte')).toHaveText('A pé')
  await page.keyboard.down('a')
  await page.waitForTimeout(2000)
  await page.keyboard.up('a')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(350)
  await mark('foot')
  await page.keyboard.press('e')
  await expect(page.getByLabel('Modo de transporte')).toHaveText(
    'Bicicleta'
  )
  await page.keyboard.down('w')
  await page.waitForTimeout(600)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await page.keyboard.up('w')
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page.getByLabel('Velocidade efetiva no Lab')).toHaveText(
    '0.000'
  )
  await ride(page, route)
  await mark('mercado')
  await page.keyboard.press('e')
  await expect(page.getByLabel('Modo de transporte')).toHaveText('A pé')
  const parked = await page.getByLabel('Posição da bicicleta').textContent()
  await page.waitForTimeout(600)
  expect(await page.getByLabel('Posição da bicicleta').textContent()).toBe(
    parked
  )
  await page.keyboard.press('e')
  await expect(page.getByLabel('Modo de transporte')).toHaveText(
    'Bicicleta'
  )
  await ride(page, [...route.slice(1, -1)].reverse().concat([[-20, -2]]))
  await mark('returned')
  await page.keyboard.press('e')
  await expect(page.getByLabel('Modo de transporte')).toHaveText('A pé')
  await mark('parked')
  expect(
    Number(await page.getByLabel('Regiões residentes').textContent())
  ).toBeLessThanOrEqual(6)
  expect(
    Number(await page.getByLabel('Regiões descarregadas').textContent())
  ).toBeGreaterThan(3)
  expect(navigations).toBe(1)
  expect(errors).toEqual([])
  expect(
    requests.some((r) => /praca-xv\.json|\/terrain\.json/.test(r))
  ).toBe(false)
  await writeFile(
    info.outputPath('bicycle-report.json'),
    JSON.stringify(
      {
        method:
          'Native keyboard, no teleport/preset/reload. Vite observational renderer probe when available; rAF in HUD, probe renderIntervals are submission intervals.',
        events,
        requests,
        navigations,
        errors
      },
      null,
      2
    ) + '\n'
  )
})
test('bicycle envelope remains outside a failed region and retry resumes safely', async ({
  page
}, info) => {
  test.setTimeout(200000)
  const pattern = '**/data/graphics-lab/regions/-1_0.json'
  let recovered = false
  await page.route(pattern, (r) =>
    r.fulfill({ status: 503, body: 'unavailable' })
  )
  await page.goto('/graphics-lab')
  await expect(page.locator('.lab-status')).toContainText(
    'Cenário pronto',
    { timeout: 30000 }
  )
  await page.getByRole('button', { name: 'Explorar cenário' }).click()
  await page.keyboard.press('e')
  await expect(page.getByLabel('Modo de transporte')).toHaveText(
    'Bicicleta'
  )
  await ride(page, [...route.slice(0, 5), [-180, 54]], async () => {
    expect(recovered).toBe(false)
    recovered = true
    const p = await position(page)
    expect(p[0]).toBeGreaterThanOrEqual(-126.96)
    await page.screenshot({ path: info.outputPath('bike-safe-border.png') })
    await page.unroute(pattern)
    await page.locator('.lab-settings>summary').click()
    await page
      .getByRole('button', { name: 'Tentar regiões novamente' })
      .click()
    await expect(page.getByLabel('Streaming geográfico')).toContainText(
      '-1:0 ready',
      { timeout: 20000 }
    )
    await page.locator('.lab-settings>summary').click()
    await page.getByRole('button', { name: 'Explorar cenário' }).click()
  })
  expect(recovered).toBe(true)
  expect((await position(page))[0]).toBeLessThan(-130)
  expect(
    Number(await page.getByLabel('Regiões residentes').textContent())
  ).toBeLessThanOrEqual(6)
})
test('original avatar and static snapshot preserve cycling, profiles and safe dismount', async ({
  page
}) => {
  await page.goto('/graphics-lab?streaming=off&avatar=original')
  await expect(page.locator('.lab-status')).toContainText(
    'Cenário pronto',
    { timeout: 30000 }
  )
  await page.getByRole('button', { name: 'Explorar cenário' }).click()
  await page.keyboard.press('e')
  await expect(page.getByLabel('Modo de transporte')).toHaveText(
    'Bicicleta'
  )
  await expect(
    page.getByLabel('Visual do personagem', { exact: true })
  ).toContainText('Personagem original')
  await page.locator('.lab-settings>summary').click()
  await page.getByLabel('Qualidade gráfica').selectOption('low')
  await page.locator('.lab-settings>summary').click()
  await page.getByRole('button', { name: 'Explorar cenário' }).click()
  await page.keyboard.down('w')
  await page.waitForTimeout(800)
  await page.keyboard.up('w')
  const beforeReverse = await position(page)
  await page.keyboard.down('Shift')
  await page.keyboard.down('s')
  // HUD snapshots arrive at 4 Hz; verify actual displacement, not a fixed sleep.
  await expect
    .poll(
      async () => {
        const p = await position(page)
        return p[0] + p[2]
      },
      { timeout: 5000 }
    )
    .toBeGreaterThan(beforeReverse[0] + beforeReverse[2] + 0.3)
  await page.keyboard.up('s')
  await page.keyboard.up('Shift')
  await page.keyboard.press('e')
  await expect(page.getByLabel('Modo de transporte')).toHaveText('A pé', {
    timeout: 5000
  })
  await expect(page.locator('canvas')).toHaveCount(1)
})
