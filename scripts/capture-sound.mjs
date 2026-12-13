import { chromium, expect } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { installSoundProbe, soundRms } from '../e2e/soundProbe.ts'

const [
  origin = 'http://127.0.0.1:5173',
  output = 'docs/playtests/issue-41'
] = process.argv.slice(2)
const living = process.env.TREVVOS_CAPTURE_NPCS === '1'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  args:
    process.platform === 'win32'
      ? ['--use-angle=d3d11', '--enable-gpu']
      : []
})
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 }
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(installSoundProbe)
  await page.goto(`${origin}/graphics-lab?clock=paused`)
  await expect(page.locator('.lab-status')).toContainText(
    'Cenário pronto',
    { timeout: 30000 }
  )
  if (living) {
    await page.waitForTimeout(20000)
    await expect
      .poll(async () =>
        Number(await page.getByLabel('NPCs ativos').textContent())
      )
      .toBeGreaterThan(0)
  }
  await page.locator('.lab-settings>summary').click()
  await page
    .getByRole('button', { name: 'Ativar áudio', exact: true })
    .click()
  await expect(page.getByLabel('Estado do áudio')).toHaveText('Ativo')
  await expect.poll(() => page.evaluate(soundRms)).toBeGreaterThan(0.001)
  const capture = await page.evaluate(() => {
    const p = globalThis.window.soundProbe,
      canvas = globalThis.document.querySelector('canvas')
    if (!p.tap || !canvas)
      throw new Error('Missing audio tap or world canvas')
    const stream = canvas.captureStream(25)
    p.tap.stream.getAudioTracks().forEach((track) => stream.addTrack(track))
    const mimeType = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus'
    ].find((type) => globalThis.MediaRecorder.isTypeSupported(type))
    if (!mimeType) throw new Error('WebM + Opus recording unsupported')
    p.recorder = new globalThis.MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 1400000,
      audioBitsPerSecond: 96000
    })
    p.recorder.ondataavailable = (event) => {
      if (event.data.size) p.chunks.push(event.data)
    }
    p.recorder.start(1000)
    return {
      mimeType,
      audioTracks: stream.getAudioTracks().length,
      videoTracks: stream.getVideoTracks().length,
      sampleRate: p.contexts[0].sampleRate
    }
  })
  const soundSamples = []
  async function note(label, image = false) {
    soundSamples.push({
      label,
      rms: await page.evaluate(soundRms),
      resources: await page
        .getByLabel('Diagnóstico do áudio')
        .textContent(),
      pedestrians: living
        ? await page.getByLabel('População de pedestres').textContent()
        : undefined
    })
    if (image) await page.screenshot({ path: `${output}/${label}.png` })
  }
  await note('day-controls', !living)
  await page.locator('.lab-settings>summary').click()
  await page.getByRole('button', { name: 'Explorar cenário' }).click()
  await page.keyboard.press('e')
  await expect(page.getByLabel('Modo de transporte')).toHaveText(
    'Bicicleta'
  )
  await page.keyboard.down('w')
  await page.waitForTimeout(1800)
  await page.keyboard.up('w')
  await note('bicycle', true)
  await page.keyboard.down('s')
  await page.waitForTimeout(1300)
  await page.keyboard.up('s')
  await page.waitForTimeout(800)
  await page.keyboard.press('e')
  await expect(page.getByLabel('Modo de transporte')).toHaveText('A pé')
  await page.waitForTimeout(3500)
  await page.keyboard.down('w')
  await page.waitForTimeout(1900)
  await page.keyboard.up('w')
  await page.waitForTimeout(800)
  await note('walk', !living)
  await page.keyboard.down('s')
  await page.waitForTimeout(1700)
  await page.keyboard.up('s')
  await page.waitForTimeout(800)
  await page.keyboard.down('Shift')
  await page.keyboard.down('d')
  await page.waitForTimeout(1000)
  await page.keyboard.up('d')
  await page.keyboard.up('Shift')
  await page.waitForTimeout(800)
  await page.keyboard.down('a')
  await page.waitForTimeout(1700)
  await page.keyboard.up('a')
  await page.waitForTimeout(800)
  await page.mouse.move(850, 450)
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(living ? 250 : 490, living ? 450 : 230, {
    steps: 20
  })
  await page.mouse.up({ button: 'right' })
  if (living) {
    await page.waitForTimeout(1500)
    await note('pedestrians-day', true)
    await page.keyboard.down('w')
    await page.waitForTimeout(2400)
    await page.keyboard.up('w')
    await page.waitForTimeout(600)
    await note('pedestrians-close', true)
  }
  await page.locator('.lab-settings>summary').click()
  await page.getByRole('button', { name: 'Noite', exact: true }).click()
  await page.waitForTimeout(7000)
  await note('night-controls', true)
  await page.getByLabel('Clima simulado').selectOption('rain')
  await page.waitForTimeout(6500)
  await note('rain-controls', true)
  await page.locator('.lab-settings>summary').click()
  await page.waitForTimeout(3500)
  const encoded = await page.evaluate(async () => {
    const p = globalThis.window.soundProbe,
      recorder = p.recorder
    if (!recorder) throw new Error('No recorder')
    await new Promise((resolve) => {
      recorder.onstop = resolve
      recorder.stop()
    })
    const blob = new Blob(p.chunks, { type: recorder.mimeType })
    recorder.stream.getTracks().forEach((track) => track.stop())
    return await new Promise((resolve, reject) => {
      const reader = new globalThis.FileReader()
      reader.onload = () => {
        const result = String(reader.result)
        resolve(result.slice(result.lastIndexOf(',') + 1))
      }
      reader.onerror = reject
      reader.readAsDataURL(blob)
    })
  })
  const video = Buffer.from(encoded, 'base64')
  expect(video.subarray(0, 4).toString('hex')).toBe('1a45dfa3')
  expect(video.includes(Buffer.from('OpusHead'))).toBe(true)
  expect(video.byteLength).toBeGreaterThan(100000)
  await writeFile(`${output}/soundscape.webm`, video)
  await writeFile(
    `${output}/capture.json`,
    JSON.stringify(
      {
        captured: new Date().toISOString(),
        ...capture,
        bytes: video.byteLength,
        soundSamples,
        errors,
        note: 'Real world canvas capture + parallel tap of final native Web Audio mix. HUD appears in screenshots only. No microphone or imported soundtrack.'
      },
      null,
      2
    ) + '\n'
  )
  expect(errors).toEqual([])
  console.log(
    JSON.stringify({ ...capture, bytes: video.byteLength, soundSamples })
  )
} finally {
  await browser.close()
}
