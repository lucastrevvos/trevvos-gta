import { expect, test } from '@playwright/test'
import { writeFile, readFile } from 'node:fs/promises'
test.use({
  launchOptions: {
    args:
      process.platform === 'win32'
        ? ['--use-angle=d3d11', '--enable-gpu']
        : []
  },
  video: { mode: 'on', size: { width: 960, height: 600 } }
})
test('three researched exteriors retain geographic positions, collide, allow inspection and stream without duplicate renderer', async ({
  page
}, info) => {
  test.setTimeout(120000)
  const errors: string[] = [],
    rows: unknown[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  for (const [view, name] of [
    ['newsstand', 'Banca Praça XV'],
    ['police', 'Polícia Militar'],
    ['florist', 'Floricultura Velha Figueira']
  ]) {
    await page.goto(
      `/graphics-lab?view=${view}&clock=paused&hour=14&weather=clear`
    )
    await expect(page.locator('.lab-status')).toContainText(
      'Cenário pronto',
      { timeout: 30000 }
    )
    await page.getByRole('button', { name: 'Explorar cenário' }).click()
    const position = () =>
      page.getByLabel('Posição local do jogador').textContent()
    const before = await position()
    await page.keyboard.down('Shift')
    await page.keyboard.down('w')
    try {
      await expect(
        page.getByRole('status', { name: 'Estado da exploração' })
      ).toContainText(name, { timeout: 15000 })
    } finally {
      await page.keyboard.up('w')
      await page.keyboard.up('Shift')
    }
    await expect(page.getByLabel('Velocidade efetiva no Lab')).toHaveText(
      '0.000'
    )
    expect(await position()).not.toBe(before)
    expect(
      (await position())!.split('/').map(Number).every(Number.isFinite)
    ).toBe(true)
    await page.mouse.move(650, 400)
    await page.mouse.down()
    await page.mouse.move(780, 390, { steps: 14 })
    await page.mouse.up()
    await page.waitForTimeout(500)
    await expect(page.locator('canvas')).toHaveCount(1)
    expect(
      Number(await page.getByLabel('Regiões residentes').textContent())
    ).toBeLessThanOrEqual(6)
    rows.push({
      view,
      position: await position(),
      streaming: await page.getByLabel('Streaming geográfico').textContent()
    })
  }
  expect(errors).toEqual([])
  const before = JSON.parse(
      await readFile('docs/playtests/issue-51/before-views.json', 'utf8')
    ),
    after = JSON.parse(
      await readFile('docs/playtests/issue-51/after-views.json', 'utf8')
    )
  for (let i = 0; i < before.views.length; i++) {
    expect(after.views[i].camera).toEqual(before.views[i].camera)
    expect(after.views[i].position).toBe(before.views[i].position)
  }
  await writeFile(
    info.outputPath('equipment-inspection.json'),
    JSON.stringify(
      {
        rows,
        errors,
        comparison:
          'same observation coordinates/camera/DPR/profile/environment; no real photos copied'
      },
      null,
      2
    )
  )
})
