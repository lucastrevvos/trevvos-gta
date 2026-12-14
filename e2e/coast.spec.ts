import { expect, test } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { walkCorridor } from './streaming-driver'
import { installSoundProbe, soundRms } from './soundProbe'
test.use({
  video: { mode: 'on', size: { width: 960, height: 600 } },
  launchOptions: {
    args:
      process.platform === 'win32'
        ? ['--use-angle=d3d11', '--enable-gpu']
        : []
  }
})

test('native foot journey Praça XV–north shore and return, resident bounds and actual coastal audio', async ({
  page
}, info) => {
  test.setTimeout(1800000)
  const plan = JSON.parse(
      await readFile('docs/graphics-lab/district-46/plan.json', 'utf8')
    ) as { access: { coordinates: [number, number][] } },
    lat = (-27.5975 * Math.PI) / 180,
    e2 = 0.00669437999014,
    d = Math.sqrt(1 - e2 * Math.sin(lat) ** 2),
    east = ((6378137 / d) * Math.cos(lat) * Math.PI) / 180,
    north = (((6378137 * (1 - e2)) / d ** 3) * Math.PI) / 180,
    route = plan.access.coordinates.map(
      ([lon, lat]) =>
        [(lon + 48.54975) * east, -(lat + 27.5975) * north] as const
    ),
    errors: string[] = [],
    marks: unknown[] = []
  let navigations = 0
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('framenavigated', (f) => {
    if (f === page.mainFrame()) navigations++
  })
  await page.addInitScript(installSoundProbe)
  await page.goto(
    '/graphics-lab?coast=pilot&clock=paused&hour=14&weather=clear'
  )
  await expect(page.locator('.lab-status')).toContainText(
    'Cenário pronto',
    { timeout: 60000 }
  )
  await page.locator('.lab-settings>summary').click()
  await page
    .getByRole('button', { name: 'Ativar áudio', exact: true })
    .click()
  await expect(page.getByLabel('Estado do áudio')).toHaveText('Ativo')
  await page.locator('.lab-settings>summary').click()
  await page.getByRole('button', { name: 'Explorar cenário' }).click()
  const position = () =>
    page.getByLabel('Posição local do jogador').textContent()
  const read = async (name: string) =>
    Number(await page.getByLabel(name).textContent())
  try {
    await walkCorridor(
      page,
      async () => {
        const resident = await read('Regiões residentes')
        expect(resident).toBeLessThanOrEqual(6)
        marks.push({
          position: await position(),
          resident,
          streaming: await page
            .getByLabel('Streaming geográfico')
            .textContent()
        })
      },
      {
        route,
        destination: async () => {
          await expect(page.getByLabel('Modo de transporte')).toHaveText(
            'A pé'
          )
          const p = await position()
          await page.locator('.lab-settings>summary').click()
          await expect
            .poll(
              () => page.getByLabel('Diagnóstico do áudio').textContent(),
              { timeout: 5000 }
            )
            .toContain('Orla norte')
          expect(await page.evaluate(soundRms)).toBeGreaterThan(0.00001)
          await page.locator('.lab-settings>summary').click()
          await page.evaluate(() => {
            const p = window.soundProbe
            p.chunks = []
            p.recorder = new MediaRecorder(p.tap!.stream, {
              mimeType: 'audio/webm;codecs=opus',
              audioBitsPerSecond: 48000
            })
            p.recorder.ondataavailable = (e) => {
              if (e.data.size) p.chunks.push(e.data)
            }
            p.recorder.start()
          })
          await page.screenshot({ path: info.outputPath('shore-day.png') })
          // Same standing player/camera through all changes; no scene reload or teleport.
          for (const condition of [
            { name: 'sunset', time: '17:30', weather: 'clear' },
            { name: 'night', time: '22:00', weather: 'clear' },
            { name: 'rain', time: '14:00', weather: 'rain' }
          ]) {
            await page.locator('.lab-settings>summary').click()
            await page
              .getByLabel('Selecionar horário', { exact: true })
              .fill(condition.time)
            await page
              .getByLabel('Clima simulado', { exact: true })
              .selectOption(condition.weather)
            await page.locator('.lab-settings>summary').click()
            await page.waitForTimeout(7000)
            expect(await position()).toBe(p)
            await page.screenshot({
              path: info.outputPath(`shore-${condition.name}.png`)
            })
          }
          const audio = await page.evaluate(async () => {
            const p = window.soundProbe
            await Promise.race([
              new Promise<void>((resolve) => {
                p.recorder!.onstop = () => resolve()
                p.recorder!.stop()
              }),
              new Promise<never>((_, reject) =>
                setTimeout(() => reject(Error('Audio flush timeout')), 5000)
              )
            ])
            return Array.from(
              new Uint8Array(
                await new Blob(p.chunks, {
                  type: 'audio/webm'
                }).arrayBuffer()
              )
            )
          })
          await writeFile(
            info.outputPath('shore-audio.webm'),
            Buffer.from(audio)
          )
          await page.locator('.lab-settings>summary').click()
          await page
            .getByLabel('Selecionar horário', { exact: true })
            .fill('14:00')
          await page
            .getByLabel('Clima simulado', { exact: true })
            .selectOption('clear')
          await page.locator('.lab-settings>summary').click()
          await page
            .getByRole('button', { name: 'Explorar cenário' })
            .click()
        }
      }
    )
    expect(navigations).toBe(1)
    expect(errors).toEqual([])
    expect(await read('Regiões descarregadas')).toBeGreaterThan(10)
    await writeFile(
      info.outputPath('coastal-route.json'),
      JSON.stringify(
        {
          marks,
          navigations,
          errors,
          video: 'Playwright native video; coast audio captured separately',
          position: await position(),
          distance: await read('Distância percorrida no Lab')
        },
        null,
        2
      )
    )
  } finally {
    await page.keyboard.up('w').catch(() => {})
    await page.keyboard.up('Shift').catch(() => {})
  }
})
