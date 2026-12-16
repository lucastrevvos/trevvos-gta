// node scripts/capture-praca-xv.mjs http://127.0.0.1:5173 after
// Same observation-only preset module must be present on the baseline server.
import { chromium, expect } from '@playwright/test'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { REFERENCE_VIEWS } from '../src/features/graphics-lab/referenceViews.ts'

const [
  url = 'http://127.0.0.1:5173',
  label = 'after',
  output = 'docs/playtests/issue-25'
] = process.argv.slice(2)
if (!['before', 'after'].includes(label))
  throw new Error('Label must be before/after')
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  args:
    process.platform === 'win32'
      ? ['--use-angle=d3d11', '--enable-gpu']
      : []
})
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1
  })
  const errors = [],
    external = [],
    views = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== new URL(url).origin)
      external.push(request.url())
  })
  for (const [view, camera] of Object.entries(REFERENCE_VIEWS).filter(
    ([key]) =>
      !process.env.TREVVOS_CAPTURE_VIEWS ||
      process.env.TREVVOS_CAPTURE_VIEWS.split(',').includes(key)
  )) {
    await page.goto(
      `${url}/graphics-lab?view=${view}&art=${process.env.TREVVOS_CAPTURE_ART ?? 'default'}&clock=paused&hour=14&weather=clear&pedestrians=off`
    )
    await expect(
      page.getByRole('status', { name: 'Estado do Graphics Lab' })
    ).toContainText('Cenário pronto', { timeout: 30_000 })
    await page.getByRole('button', { name: 'Explorar cenário' }).click()
    await page.waitForTimeout(1800)
    await page.screenshot({ path: `${output}/${label}-${view}.png` })
    views.push({
      view,
      camera,
      position: await page
        .getByLabel('Posição local do jogador')
        .textContent(),
      geographic: await page
        .getByLabel('Posição geográfica do jogador')
        .textContent(),
      gpu: await page.getByLabel('GPU do Lab').textContent()
    })
  }
  expect(errors).toEqual([])
  expect(external).toEqual([])
  await writeFile(
    `${output}/${label}-views.json`,
    JSON.stringify(
      {
        viewport: '1280x800 DPR1',
        art: process.env.TREVVOS_CAPTURE_ART ?? 'default',
        profile:
          'balanced; simulated clear 14h paused; idle human; NPCs off to isolate architecture',
        observationPresetSHA256: createHash('sha256')
          .update(
            await readFile('src/features/graphics-lab/referenceViews.ts')
          )
          .digest('hex'),
        errors,
        externalRequests: external,
        views
      },
      null,
      2
    ) + '\n'
  )
  console.log(
    `${label}: ${views.length} actual application views captured; no external requests/errors`
  )
} finally {
  await browser.close()
}
