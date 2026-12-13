import { expect, test } from '@playwright/test'
import { installSoundProbe, soundRms } from './soundProbe'

test.use({
  launchOptions: {
    args:
      process.platform === 'win32'
        ? ['--use-angle=d3d11', '--enable-gpu']
        : []
  },
  trace: 'off'
})

test('opt-in real audio, distance steps, bicycle, mute, volumes, focus and disposal preserve session', async ({
  page
}) => {
  test.setTimeout(90000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(installSoundProbe)
  await page.goto('/graphics-lab?clock=paused')
  await expect(page.locator('.lab-status')).toContainText(
    'Cenário pronto',
    { timeout: 30000 }
  )
  expect(await page.evaluate(() => window.soundProbe.contexts.length)).toBe(
    0
  )
  await page.locator('.lab-settings>summary').click()
  await page
    .getByRole('button', { name: 'Ativar áudio', exact: true })
    .click()
  await expect(page.getByLabel('Estado do áudio')).toHaveText('Ativo')
  await expect.poll(() => page.evaluate(soundRms)).toBeGreaterThan(0.001)
  const canvas = await page.locator('canvas').elementHandle()
  const steps = () =>
    page
      .getByLabel('Diagnóstico do áudio')
      .textContent()
      .then((text) => Number(text?.match(/(\d+) passos/)?.[1]))
  expect(await steps()).toBe(0)
  await page.locator('.lab-settings>summary').click()
  await page.getByRole('button', { name: 'Explorar cenário' }).click()
  await page.keyboard.press('e')
  await expect(page.getByLabel('Modo de transporte')).toHaveText(
    'Bicicleta'
  )
  const mountedSteps = await steps()
  await page.keyboard.down('w')
  await page.waitForTimeout(900)
  await page.keyboard.up('w')
  await page.keyboard.down('s')
  await page.waitForTimeout(900)
  await page.keyboard.up('s')
  expect(await steps()).toBe(mountedSteps)
  await page.waitForTimeout(500)
  await page.keyboard.press('e')
  await expect(page.getByLabel('Modo de transporte')).toHaveText('A pé')
  await page.keyboard.down('w')
  await page.waitForTimeout(1800)
  await page.keyboard.up('w')
  await expect.poll(steps).toBeGreaterThan(0)
  await page.waitForTimeout(800)
  const stopped = await steps()
  await page.waitForTimeout(600)
  expect(await steps()).toBe(stopped)
  await page.locator('.lab-settings>summary').click()
  const position = await page
    .getByLabel('Posição local do jogador')
    .textContent()
  const bike = await page.getByLabel('Posição da bicicleta').textContent()
  await page.getByRole('button', { name: 'Noite', exact: true }).click()
  await page.getByLabel('Clima simulado').selectOption('rain')
  for (const name of [
    'Volume geral',
    'Volume ambiente',
    'Volume locomoção'
  ]) {
    await page.getByLabel(name, { exact: true }).fill('0.3')
    await expect(page.getByLabel(name, { exact: true })).toHaveValue('0.3')
  }
  await page.getByLabel('Silenciar áudio', { exact: true }).check()
  await expect.poll(() => page.evaluate(soundRms)).toBeLessThan(0.00001)
  await expect(page.getByLabel('Diagnóstico do áudio')).toContainText(
    '0/9 fontes'
  )
  await page.getByLabel('Silenciar áudio', { exact: true }).uncheck()
  await expect.poll(() => page.evaluate(soundRms)).toBeGreaterThan(0.0001)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect
    .poll(() => page.evaluate(() => window.soundProbe.contexts[0].state))
    .toBe('suspended')
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page.getByLabel('Estado do áudio')).toHaveText('Ativo')
  expect(
    await page.getByLabel('Posição local do jogador').textContent()
  ).toBe(position)
  expect(await page.getByLabel('Posição da bicicleta').textContent()).toBe(
    bike
  )
  expect(await canvas!.evaluate((element) => element.isConnected)).toBe(
    true
  )
  expect(await page.evaluate(() => window.soundProbe.contexts.length)).toBe(
    1
  )
  await page
    .getByRole('button', { name: 'Desativar áudio', exact: true })
    .click()
  await expect(page.getByLabel('Estado do áudio')).toHaveText('Desativado')
  await page.evaluate(() =>
    document
      .querySelector('canvas')!
      .dispatchEvent(new Event('webglcontextlost', { cancelable: true }))
  )
  await expect(page.locator('.lab-status')).toContainText('indisponível')
  await expect
    .poll(() => page.evaluate(() => window.soundProbe.contexts[0].state))
    .toBe('closed')
  expect(errors).toEqual([])
})

test('audio construction failure is recoverable without restarting the world', async ({
  page
}) => {
  await page.addInitScript(() => {
    const native = window.AudioContext
    let first = true
    window.AudioContext = class extends native {
      constructor(options?: AudioContextOptions) {
        if (first) {
          first = false
          throw new Error('Simulated audio device failure')
        }
        super(options)
      }
    }
  })
  await page.goto('/graphics-lab?clock=paused')
  await expect(page.locator('.lab-status')).toContainText(
    'Cenário pronto',
    { timeout: 30000 }
  )
  await page.locator('.lab-settings>summary').click()
  const position = await page
    .getByLabel('Posição local do jogador')
    .textContent()
  await page
    .getByRole('button', { name: 'Ativar áudio', exact: true })
    .click()
  await expect(page.getByLabel('Estado do áudio')).toContainText(
    'tente ativar'
  )
  await page
    .getByRole('button', { name: 'Desativar áudio', exact: true })
    .click()
  await page
    .getByRole('button', { name: 'Ativar áudio', exact: true })
    .click()
  await expect(page.getByLabel('Estado do áudio')).toHaveText('Ativo')
  expect(
    await page.getByLabel('Posição local do jogador').textContent()
  ).toBe(position)
  await expect(page.locator('.lab-status')).toContainText('Cenário pronto')
})
