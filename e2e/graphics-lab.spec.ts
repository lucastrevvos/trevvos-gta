import { expect, test, type Page } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { REFERENCE_VIEWS } from '../src/features/graphics-lab/referenceViews'
import {
  createLabData,
  localPoints,
  parseElevation,
  parseGeography
} from '../src/features/graphics-lab/geography'
import { blocked } from '../src/features/graphics-lab/physics'

// Default headless Chromium selects SwiftShader on this Windows host. Record
// real integrated GPU separately; no browser flags are imposed on application users.
test.use({
  launchOptions: {
    args:
      process.platform === 'win32' && process.env.TREVVOS_SOFTWARE !== '1'
        ? ['--use-angle=d3d11', '--enable-gpu']
        : []
  },
  video: { mode: 'on', size: { width: 960, height: 600 } }
})

async function enter(page: Page, path = '/graphics-lab') {
  await page.goto(path)
  await expect(
    page.getByRole('status', { name: 'Estado do Graphics Lab' })
  ).toContainText('Cenário pronto', { timeout: 30_000 })
  await page.getByRole('button', { name: 'Explorar cenário' }).click()
  await expect(page.getByLabel('FPS do Lab')).not.toHaveText('…')
}

test('otimização reduz trabalho gráfico/candidatos e referência preserva perfil, avatar e coordenadas', async ({
  page
}, testInfo) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error' && message.text().includes('THREE'))
      errors.push(message.text())
  })
  const rows = []
  for (const mode of ['on', 'off']) {
    await enter(page, `/graphics-lab?optimization=${mode}`)
    await page.waitForTimeout(1600)
    const spawn = await position(page)
    await page.keyboard.down('d')
    await page.waitForTimeout(1400)
    rows.push({
      mode,
      spawn,
      triangles: Number(
        await page.getByLabel('Triângulos do Lab').textContent()
      ),
      candidates: Number(
        await page.getByLabel('Colisores consultados').textContent()
      ),
      surfaces: Number(
        await page.getByLabel('Superfícies consultadas').textContent()
      )
    })
    await page.keyboard.up('d')
    await page.screenshot({
      path: testInfo.outputPath(`optimization-${mode}.png`)
    })
  }
  expect(rows[0].spawn).toEqual(rows[1].spawn)
  expect(rows[0].triangles).toBeLessThan(rows[1].triangles * 0.8)
  expect(rows[0].candidates).toBeLessThan(rows[1].candidates * 0.2)
  expect(rows[0].surfaces).toBeLessThan(rows[1].surfaces * 0.2)
  await page.locator('.lab-settings>summary').click()
  await page.getByLabel('Personagem de comparação').selectOption('original')
  await expect(
    page.getByLabel('Visual do personagem', { exact: true })
  ).toContainText('Personagem original')
  await page.locator('.lab-settings>summary').click()
  await page.getByLabel('Ponto de observação').selectOption('palace')
  await expect(page).toHaveURL(/optimization=off/)
  await expect(page).toHaveURL(/avatar=original/)
  await expect(
    page.getByLabel('Visual do personagem', { exact: true })
  ).toContainText('Personagem original')
  await page.locator('.lab-settings>summary').click()
  await page.getByLabel('Modo de comparação gráfica').selectOption('on')
  await expect(page.getByLabel('Estado da otimização')).toHaveText('Otimizado')
  await expect(page.locator('canvas')).toHaveCount(1)
  expect(errors).toEqual([])
  await writeFile(
    testInfo.outputPath('optimization.json'),
    JSON.stringify(rows, null, 2)
  )
})

test('LOD/culling mantêm marcos, contato e recursos ao orbitar, alternar perfis e retornar à rota', async ({
  page
}, testInfo) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  for (const view of ['cathedral', 'palace', 'figueira']) {
    await enter(page, `/graphics-lab?view=${view}`)
    await page.waitForTimeout(1500)
    expect(
      Number(await page.getByLabel('Grupos LOD').textContent())
    ).toBeGreaterThan(0)
    await page.screenshot({ path: testInfo.outputPath(`lod-near-${view}.png`) })
    await page.mouse.move(700, 430)
    await page.mouse.down()
    await page.mouse.move(1050, 440, { steps: 30 })
    await page.mouse.up()
    await page.waitForTimeout(900)
    await expect(page.getByLabel('Contato com o solo')).toHaveText('Apoiado')
    await page.locator('.lab-settings>summary').click()
    for (const profile of ['low', 'high', 'balanced'])
      await page.getByLabel('Qualidade gráfica').selectOption(profile)
    await page.locator('.lab-settings>summary').click()
    await expect(page.locator('canvas')).toHaveCount(1)
  }
  await page.getByRole('link', { name: 'Comparar com MapLibre' }).click()
  await expect(page.getByRole('status', { name: 'Estado do mapa' })).toHaveText(
    'Mapa carregado',
    { timeout: 30000 }
  )
  // Exercise keyboard navigation too; the existing map-status overlay can
  // overlap this link during the MapLibre loading transition.
  await page.getByRole('link', { name: 'Abrir Graphics Lab →' }).focus()
  await page.keyboard.press('Enter')
  await expect(
    page.getByRole('status', { name: 'Estado do Graphics Lab' })
  ).toContainText('Cenário pronto')
  await expect(page.locator('canvas')).toHaveCount(1)
  expect(errors).toEqual([])
})

test('física: aceleração, frenagem, reversão e contato real alimentam animação e HUD', async ({
  page
}, testInfo) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await enter(page)
  const read = async (label: string) =>
    Number(await page.getByLabel(label).textContent())
  await page.keyboard.down('d')
  await expect
    .poll(() => read('Velocidade efetiva no Lab'))
    .toBeGreaterThan(1.4)
  await page.keyboard.down('Shift')
  await expect
    .poll(() => read('Velocidade efetiva no Lab'))
    .toBeGreaterThan(4.3)
  const running = await read('Distância percorrida no Lab')
  await page.keyboard.up('d')
  await page.keyboard.up('Shift')
  await expect.poll(() => read('Velocidade efetiva no Lab')).toBe(0)
  const braking = await read('Distância percorrida no Lab')
  expect(braking).toBeGreaterThan(running + 0.2)
  await page.screenshot({ path: testInfo.outputPath('braking-contact.png') })
  await page.waitForTimeout(500)
  expect(await read('Distância percorrida no Lab')).toBe(braking)
  await expect(page.getByLabel('Contato com o solo')).toHaveText('Apoiado')
  const before = await position(page)
  await page.keyboard.down('ArrowLeft')
  await page.waitForTimeout(1200)
  await page.keyboard.up('ArrowLeft')
  await expect.poll(() => read('Velocidade efetiva no Lab')).toBe(0)
  expect((await position(page))[0]).toBeLessThan(before[0] - 1)
  expect(await read('CPU física média')).toBeGreaterThanOrEqual(0)
  expect(errors).toEqual([])
})

test('física: a 10 Hz o corpo percorre metros, colide e limpa impulso no blur', async ({
  page
}, testInfo) => {
  // Synthetic presentation cadence only; this is a tunnelling/clock regression,
  // not a mobile GPU benchmark. Keep cancellation semantics for route cleanup.
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window)
    const cancel = window.cancelAnimationFrame.bind(window)
    let serial = 0
    const pending = new Map<number, number>()
    window.requestAnimationFrame = (callback) => {
      const id = ++serial,
        start = performance.now()
      const tick = (now: number) => {
        if (!pending.has(id)) return
        if (now - start < 98) pending.set(id, raf(tick))
        else {
          pending.delete(id)
          callback(now)
        }
      }
      pending.set(id, raf(tick))
      return id
    }
    window.cancelAnimationFrame = (id) => {
      const native = pending.get(id)
      if (native !== undefined) cancel(native)
      pending.delete(id)
    }
  })
  await enter(page, '/graphics-lab?view=figueira')
  const start = await position(page)
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  await page.waitForTimeout(1600)
  const moved = await position(page)
  expect(moved[2]).toBeLessThan(start[2] - 3)
  expect(
    Number(await page.getByLabel('Subpassos físicos').textContent())
  ).toBeGreaterThanOrEqual(10)
  await expect(
    page.getByRole('status', { name: 'Estado da exploração' })
  ).toContainText('Velha Figueira', { timeout: 15000 })
  await outsideBuildings(page)
  await page.waitForTimeout(700)
  // An oblique facade allows tangent motion; collision must prevent penetration,
  // not incorrectly freeze the player's world Z coordinate.
  await outsideBuildings(page)
  await page.screenshot({ path: testInfo.outputPath('collision-10hz.png') })
  await page.keyboard.up('w')
  await page.keyboard.down('s')
  await page.waitForTimeout(500)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  const paused = await position(page)
  await page.waitForTimeout(600)
  expect(await position(page)).toEqual(paused)
  await page.keyboard.up('s')
  await page.keyboard.up('Shift')
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect
    .poll(async () =>
      Number(await page.getByLabel('Velocidade efetiva no Lab').textContent())
    )
    .toBe(0)
  await expect(page.locator('canvas')).toHaveCount(1)
})

test('humano articulado mistura idle/walk/run, acompanha velocidade e gira naturalmente', async ({
  page
}, testInfo) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await enter(page)
  await expect(
    page.getByLabel('Visual do personagem', { exact: true })
  ).toContainText('Humano articulado')
  const readWeights = async () =>
    (await page.getByLabel('Pesos de animação').textContent())!
      .split(' / ')
      .map(Number)
  await page.keyboard.down('d')
  await page.waitForTimeout(700)
  expect((await readWeights())[1]).toBeGreaterThan(0.9)
  await page.screenshot({ path: testInfo.outputPath('human-walk.png') })
  await page.keyboard.down('Shift')
  await page.waitForTimeout(800)
  expect((await readWeights())[2]).toBeGreaterThan(0.9)
  expect(
    Number(await page.getByLabel('Reprodução de animação').textContent())
  ).toBeCloseTo(1, 2)
  await page.screenshot({ path: testInfo.outputPath('human-run.png') })
  await page.keyboard.up('d')
  await page.keyboard.up('Shift')
  // Braking precedes the blend to idle; wait for observable settlement.
  await expect
    .poll(async () => (await readWeights())[0], { timeout: 2500 })
    .toBeGreaterThan(0.99)
  await page.keyboard.down('ArrowLeft')
  await page.waitForTimeout(700)
  await page.keyboard.up('ArrowLeft')
  await page.keyboard.down('w')
  await page.waitForTimeout(700)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  const stopped = await position(page)
  await page.waitForTimeout(400)
  expect(await position(page)).toEqual(stopped)
  await page.keyboard.up('w')
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await page.waitForTimeout(400)
  await expect(page.locator('canvas')).toHaveCount(1)
  expect(errors).toEqual([])
})

test('falhas do humano e das texturas usam original, recuperam e permitem comparação explícita', async ({
  page
}) => {
  await page.route('**/models/human/casual-walker.glb', (route) =>
    route.fulfill({ status: 503, body: 'unavailable' })
  )
  await enter(page)
  await expect(
    page.getByLabel('Visual do personagem', { exact: true })
  ).toContainText('fallback')
  await page.locator('.lab-settings>summary').click()
  await page.unroute('**/models/human/casual-walker.glb')
  await page.route('**/vendor/basis/basis_transcoder.wasm', (route) =>
    route.fulfill({ status: 404, body: 'missing texture decoder' })
  )
  await page
    .getByRole('button', { name: 'Tentar modelo humano novamente' })
    .click()
  await expect(
    page.getByRole('status', { name: 'Estado do Graphics Lab' })
  ).toContainText('Cenário pronto', { timeout: 30_000 })
  await expect(
    page.getByLabel('Visual do personagem', { exact: true })
  ).toContainText('fallback')
  await page.unroute('**/vendor/basis/basis_transcoder.wasm')
  await page
    .getByRole('button', { name: 'Tentar modelo humano novamente' })
    .click()
  await expect(
    page.getByLabel('Visual do personagem', { exact: true })
  ).toContainText('Humano articulado', { timeout: 30_000 })
  await expect(page.locator('canvas')).toHaveCount(1)
  await page.getByLabel('Personagem de comparação').selectOption('original')
  await expect(page).toHaveURL(/avatar=original/)
  await expect(
    page.getByLabel('Visual do personagem', { exact: true })
  ).toContainText('Personagem original', { timeout: 20_000 })
  await expect(page.locator('canvas')).toHaveCount(1)
})

test('refinamento mantém poses comparativas reais, pontos acessíveis e um renderer', async ({
  page
}, testInfo) => {
  const before = JSON.parse(
    await readFile('docs/playtests/issue-25/before-views.json', 'utf8')
  ) as { views: { view: string; position: string; camera: unknown }[] }
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  const report = []
  for (const [id, camera] of Object.entries(REFERENCE_VIEWS)) {
    // Exact historical capture comparisons use the preserved original dataset.
    // The default streamed terrain uses the canonical 4m regional DEM lattice.
    await page.goto(`/graphics-lab?view=${id}&streaming=off`)
    await expect(
      page.getByRole('status', { name: 'Estado do Graphics Lab' })
    ).toContainText('Cenário pronto', { timeout: 30_000 })
    await page.getByRole('button', { name: 'Explorar cenário' }).click()
    await page.waitForTimeout(1800)
    const current = await page
      .getByLabel('Posição local do jogador')
      .textContent()
    const baseline = before.views.find((row) => row.view === id)
    expect(current).toBe(baseline?.position)
    expect(camera).toEqual(baseline?.camera)
    await expect(page.locator('canvas')).toHaveCount(1)
    await page.screenshot({ path: testInfo.outputPath(`refined-${id}.png`) })
    report.push({ id, camera, position: current, metrics: await metrics(page) })
  }
  await page.locator('.lab-settings>summary').click()
  await page.getByLabel('Ponto de observação').selectOption('palace')
  await expect(page).toHaveURL(/view=palace/)
  await expect(
    page.getByRole('status', { name: 'Estado do Graphics Lab' })
  ).toContainText('Cenário pronto')
  expect(errors).toEqual([])
  await writeFile(
    testInfo.outputPath('landmark-views.json'),
    JSON.stringify(report, null, 2)
  )
})

test('cercamento e apoios refinados bloqueiam corrida sem perder órbita e caminhada', async ({
  page
}, testInfo) => {
  await page.goto('/graphics-lab?view=figueira')
  await expect(
    page.getByRole('status', { name: 'Estado do Graphics Lab' })
  ).toContainText('Cenário pronto')
  await page.getByRole('button', { name: 'Explorar cenário' }).click()
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  await expect(
    page.getByRole('status', { name: 'Estado da exploração' })
  ).toContainText('Obstáculo', { timeout: 12_000 })
  await page.keyboard.up('Shift')
  await page.keyboard.up('w')
  await page.screenshot({ path: testInfo.outputPath('figueira-collision.png') })
  const hit = await position(page)
  await page.keyboard.down('d')
  await page.waitForTimeout(700)
  await page.keyboard.up('d')
  const moved = await position(page)
  expect(Math.hypot(moved[0] - hit[0], moved[2] - hit[2])).toBeGreaterThan(0.2)
  await page.mouse.move(850, 400)
  await page.mouse.down()
  await page.mouse.move(700, 410, { steps: 20 })
  await page.mouse.up()
  await expect(page.locator('canvas')).toHaveCount(1)
  await expect(
    page.getByRole('img', { name: 'Minimapa geográfico do Lab' })
  ).toBeVisible()
})
async function position(page: Page) {
  return (
    (await page.getByLabel('Posição local do jogador').textContent()) ?? ''
  )
    .split(' / ')
    .map(Number)
}
async function outsideBuildings(page: Page) {
  const data = createLabData(
    parseGeography(
      JSON.parse(
        await readFile('public/data/graphics-lab/praca-xv.json', 'utf8')
      )
    ),
    parseElevation(
      JSON.parse(
        await readFile('public/data/graphics-lab/terrain.json', 'utf8')
      )
    )
  )
  const [x, , z] = await position(page)
  for (const feature of data.geography.features) {
    if (
      feature.geometry.type !== 'Polygon' ||
      !(feature.tags.building || feature.tags['building:part'])
    )
      continue
    const rings = feature.geometry.coordinates.map((ring) =>
      localPoints(data, ring)
    )
    // Diagnostics round X/Z to 1 cm; allow only that observation error.
    expect(
      blocked({ x, z }, { id: feature.id, type: 'polygon', rings }, 0.31),
      feature.id
    ).toBe(false)
  }
}
async function metrics(page: Page) {
  const read = async (name: string) =>
    Number(await page.getByLabel(name).textContent())
  return {
    fps: await read('FPS do Lab'),
    frameMs: await read('Frame time do Lab'),
    p95Ms: await read('P95 do Lab'),
    calls: await read('Draw calls do Lab'),
    triangles: await read('Triângulos do Lab'),
    loadMs: await read('Carga inicial do Lab'),
    heap: await page.getByLabel('Heap do Lab').textContent(),
    gpu: await page.getByLabel('GPU do Lab').textContent(),
    physicsMs: await read('CPU física média'),
    physicsP95Ms: await read('CPU física p95'),
    physicsSteps: await read('Subpassos físicos')
  }
}

test('geografia real, câmera independente, walk/run, colisão mapeada e comparação preservada', async ({
  page
}, testInfo) => {
  const errors: string[] = [],
    external: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== 'http://127.0.0.1:5182')
      external.push(request.url())
  })
  await enter(page)
  const start = await position(page)
  await page.keyboard.down('w')
  // Neighbor shader first-use can delay startup frames. Assert observable
  // movement; cold-load hitches are measured separately by the benchmark.
  await expect
    .poll(async () => (await position(page))[2], { timeout: 10000 })
    .toBeLessThan(start[2] - 0.5)
  await page.keyboard.up('w')
  const walk = await position(page)
  expect(walk[2]).toBeLessThan(start[2] - 0.5)
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  await expect(
    page.getByRole('status', { name: 'Animação no Lab' })
  ).toContainText('Correndo')
  await outsideBuildings(page)
  await page.keyboard.up('w')
  await page.keyboard.up('Shift')
  // The new slide can route around the first corner on the old plaza path.
  // Use the published Figueira observation point for a reproducible collision.
  await page.goto('/graphics-lab?view=figueira')
  await expect(
    page.getByRole('status', { name: 'Estado do Graphics Lab' })
  ).toContainText('Cenário pronto')
  await page.getByRole('button', { name: 'Explorar cenário' }).click()
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  await expect(
    page.getByRole('status', { name: 'Estado da exploração' })
  ).toContainText('Velha Figueira', { timeout: 12_000 })
  await outsideBuildings(page)
  await page.waitForTimeout(500)
  await outsideBuildings(page)
  await page.screenshot({ path: testInfo.outputPath('lab-collision.png') })
  await page.keyboard.up('w')
  await page.keyboard.up('Shift')
  await expect(
    page.getByRole('status', { name: 'Animação no Lab' })
  ).toContainText('Parado')
  const canvas = page.locator('canvas')
  await canvas.hover()
  await page.mouse.down()
  await page.mouse.move(850, 440, { steps: 20 })
  await page.mouse.up()
  await page.waitForTimeout(700)
  await page.screenshot({ path: testInfo.outputPath('lab-orbit.png') })
  await page.keyboard.down('s')
  await page.waitForTimeout(500)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  const blurred = await position(page)
  await page.waitForTimeout(500)
  expect(await position(page)).toEqual(blurred)
  await page.keyboard.up('s')
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page.locator('canvas')).toHaveCount(1)
  await expect(
    page.getByRole('link', { name: '© OpenStreetMap contributors · ODbL' })
  ).toBeVisible()
  expect(external).toEqual([])
  expect(errors).toEqual([])
  await page.getByRole('link', { name: 'Comparar com MapLibre' }).click()
  await expect(page.getByRole('status', { name: 'Estado do mapa' })).toHaveText(
    'Mapa carregado',
    { timeout: 30_000 }
  )
  await expect(
    page.getByRole('heading', { name: 'Florianópolis' })
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Abrir Graphics Lab →' })
  ).toBeVisible()
  await expect(page.locator('canvas')).toHaveCount(1)
})

test('benchmark desktop comparável: sombras/perfis, FPS, geometrias e memória', async ({
  page
}, testInfo) => {
  await enter(page)
  await page.waitForTimeout(1800)
  await page.screenshot({ path: testInfo.outputPath('lab-desktop.png') })
  const report: {
    profile: string
    measurement: Awaited<ReturnType<typeof metrics>>
  }[] = []
  for (const profile of ['balanced', 'low', 'high', 'ambient-only']) {
    await enter(page)
    await page.locator('.lab-settings>summary').click()
    await page
      .getByLabel('Qualidade gráfica')
      .selectOption(profile === 'ambient-only' ? 'low' : profile)
    if (profile === 'ambient-only')
      await page
        .getByRole('checkbox', { name: 'Luz solar de estudo' })
        .uncheck()
    await page.locator('.lab-settings>summary').click()
    await page.getByRole('button', { name: 'Explorar cenário' }).click()
    await page.keyboard.down('d')
    await page.waitForTimeout(3500)
    report.push({ profile, measurement: await metrics(page) })
    await page.keyboard.up('d')
  }
  expect(
    report.every(
      (row) =>
        row.measurement.fps > 0 &&
        row.measurement.calls > 0 &&
        row.measurement.triangles > 0
    )
  ).toBe(true)
  expect(report[1].measurement.calls).toBeLessThan(report[0].measurement.calls)
  const payload = {
    environment:
      'Windows, 1280x800 viewport, native DPR 1, no CPU throttle; renderer GPU string in each sample',
    samples: report,
    note: 'Rolling max 120 rAF intervals; renderer.info manually reset per frame, includes shadow passes; target 60 FPS is not guaranteed.'
  }
  await writeFile(
    testInfo.outputPath('lab-performance.json'),
    JSON.stringify(payload, null, 2)
  )
  console.log(JSON.stringify(payload))
  await page.locator('.lab-settings>summary').click()
  await page.getByLabel('Qualidade gráfica').selectOption('low')
  await page.locator('.lab-settings>summary').click()
  await page.screenshot({ path: testInfo.outputPath('lab-low-profile.png') })
})

test('falha de dados e GLB permite recuperação, sem duplicar instâncias', async ({
  page
}) => {
  await page.route('**/data/graphics-lab/*/catalog.json', (route) =>
    route.fulfill({ status: 503, body: 'unavailable' })
  )
  await page.goto('/graphics-lab')
  await expect(page.getByRole('alert')).toContainText(
    'Não foi possível preparar'
  )
  await page.unroute('**/data/graphics-lab/*/catalog.json')
  await page.route('**/models/human/casual-walker.glb', (route) =>
    route.fulfill({ status: 404, body: 'missing human' })
  )
  await page.route('**/models/trevvos-citizen.glb', (route) =>
    route.fulfill({ status: 404, body: 'missing' })
  )
  await page.getByRole('button', { name: 'Recarregar Graphics Lab' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await page.unroute('**/models/trevvos-citizen.glb')
  await page.unroute('**/models/human/casual-walker.glb')
  await page.getByRole('button', { name: 'Recarregar Graphics Lab' }).click()
  await expect(
    page.getByRole('status', { name: 'Estado do Graphics Lab' })
  ).toContainText('Cenário pronto', { timeout: 30_000 })
  await expect(page.locator('canvas')).toHaveCount(1)
})

test('HUD móvel e perfil leve mantêm terreno, câmera e controles acessíveis', async ({
  page
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await enter(page)
  await page.locator('.lab-settings>summary').click()
  await page.getByLabel('Qualidade gráfica').selectOption('low')
  await page.locator('.lab-settings>summary').click()
  await page.getByRole('button', { name: 'Explorar cenário' }).click()
  await page.keyboard.down('ArrowRight')
  await page.waitForTimeout(500)
  await page.keyboard.up('ArrowRight')
  await expect(
    page.getByRole('img', { name: 'Minimapa geográfico do Lab' })
  ).toBeVisible()
  const hud = await page
    .getByRole('complementary', { name: 'HUD Graphics Lab' })
    .boundingBox()
  expect(hud && hud.x >= 0 && hud.x + hud.width <= 390).toBeTruthy()
  await page.screenshot({ path: testInfo.outputPath('lab-mobile.png') })
  const measured = await metrics(page)
  await writeFile(
    testInfo.outputPath('lab-mobile-performance.json'),
    JSON.stringify({ viewport: '390x844', ...measured }, null, 2)
  )
  await expect(page.locator('canvas')).toHaveCount(1)
  await expect(
    page.getByRole('link', { name: '© OpenStreetMap contributors · ODbL' })
  ).toBeVisible()
})

test('compara cadência de caminhada MapLibre e Three.js no mesmo backend gráfico', async ({
  page
}, testInfo) => {
  async function sample() {
    await page.keyboard.down('d')
    const values = await page.evaluate(
      () =>
        new Promise<number[]>((resolve) => {
          const samples: number[] = [],
            start = performance.now()
          let previous = start
          function frame(now: number) {
            samples.push(now - previous)
            previous = now
            if (now - start < 2400) requestAnimationFrame(frame)
            else resolve(samples.slice(1).sort((a, b) => a - b))
          }
          requestAnimationFrame(frame)
        })
    )
    await page.keyboard.up('d')
    return {
      samples: values.length,
      medianMs: values[Math.floor(values.length * 0.5)],
      p95Ms: values[Math.floor(values.length * 0.95)]
    }
  }
  await page.goto('/')
  await expect(page.getByRole('status', { name: 'Estado do mapa' })).toHaveText(
    'Mapa carregado',
    { timeout: 30_000 }
  )
  await page.getByText('Visão 2D / 3D', { exact: true }).click()
  await expect(
    page.getByRole('status', { name: 'Estado do personagem' })
  ).toContainText('Personagem pronto', { timeout: 20_000 })
  await page.getByRole('button', { name: 'Controlar personagem' }).click()
  await expect(page.getByLabel('Zoom do mapa')).toHaveText('21.2')
  await page.waitForTimeout(1400)
  const maplibre = await sample()
  await page.screenshot({
    path: testInfo.outputPath('comparison-maplibre.png')
  })
  await enter(page)
  await page.waitForTimeout(1200)
  const three = await sample()
  await page.screenshot({ path: testInfo.outputPath('comparison-three.png') })
  const report = {
    backend: await page.getByLabel('GPU do Lab').textContent(),
    viewport: '1280x800 DPR1, no CPU throttle',
    maplibre,
    three,
    note: 'Page rAF responsiveness during camera-relative walking. Different scene content/camera/shadow workload; not an apples-to-apples GPU throughput comparison.'
  }
  await writeFile(
    testInfo.outputPath('comparison-performance.json'),
    JSON.stringify(report, null, 2)
  )
  console.log(JSON.stringify(report))
})
