import { chromium, expect } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { installSoundProbe, soundRms } from '../e2e/soundProbe.ts'

const [
  origin = 'http://127.0.0.1:5173',
  output = 'docs/playtests/issue-48'
] = process.argv.slice(2)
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
    }),
    errors = [],
    samples = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(installSoundProbe)
  await page.goto(
    `${origin}/graphics-lab?coast=pilot&view=coast&clock=paused&hour=14&weather=clear`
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
  await expect(page.getByLabel('Diagnóstico do áudio')).toContainText(
    'Orla norte'
  )
  await page.locator('.lab-settings>summary').click()
  await page.waitForTimeout(3000)
  const position = await page
    .getByLabel('Posição local do jogador')
    .textContent()
  const capture = await page.evaluate(() => {
    const p = globalThis.window.soundProbe,
      canvas = globalThis.document.querySelector('canvas')
    if (!canvas || !p.tap) throw Error('Missing native canvas/audio tap')
    const stream = canvas.captureStream(25)
    p.tap.stream.getAudioTracks().forEach((t) => stream.addTrack(t))
    const mimeType = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus'
    ].find((m) => globalThis.MediaRecorder.isTypeSupported(m))
    if (!mimeType) throw Error('WebM + Opus unsupported')
    p.chunks = []
    p.recorder = new globalThis.MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 1300000,
      audioBitsPerSecond: 64000
    })
    p.recorder.ondataavailable = (e) => {
      if (e.data.size) p.chunks.push(e.data)
    }
    p.recorder.start(1000)
    return {
      mimeType,
      audioTracks: stream.getAudioTracks().length,
      videoTracks: stream.getVideoTracks().length
    }
  })
  for (const condition of [
    { id: 'day', time: '14:00', weather: 'clear' },
    { id: 'sunset', time: '17:30', weather: 'clear' },
    { id: 'night', time: '22:00', weather: 'clear' },
    { id: 'rain', time: '14:00', weather: 'rain' }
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
    expect(
      await page.getByLabel('Posição local do jogador').textContent()
    ).toBe(position)
    const rms = await page.evaluate(soundRms)
    expect(rms).toBeGreaterThan(0.00001)
    await page.screenshot({ path: `${output}/sea-${condition.id}.png` })
    samples.push({
      ...condition,
      rms,
      audio: await page.getByLabel('Diagnóstico do áudio').textContent(),
      streaming: await page.getByLabel('Streaming geográfico').textContent()
    })
  }
  const encoded = await page.evaluate(async () => {
    const p = globalThis.window.soundProbe,
      r = p.recorder
    if (!r) throw Error('Missing recorder')
    await Promise.race([
      new Promise((resolve) => {
        r.onstop = resolve
        r.stop()
      }),
      new Promise((_, reject) =>
        setTimeout(() => reject(Error('Recorder flush timeout')), 5000)
      )
    ])
    const blob = new Blob(p.chunks, { type: r.mimeType })
    r.stream.getTracks().forEach((t) => t.stop())
    return Array.from(new Uint8Array(await blob.arrayBuffer()))
  })
  const bytes = Buffer.from(encoded)
  expect(bytes.includes(Buffer.from('OpusHead'))).toBe(true)
  expect(errors).toEqual([])
  await writeFile(`${output}/coastal-environment.webm`, bytes)
  await writeFile(
    `${output}/capture.json`,
    JSON.stringify(
      {
        captured: new Date().toISOString(),
        browser: browser.version(),
        viewport: '1280x800 DPR1',
        position,
        ...capture,
        bytes: bytes.length,
        samples,
        errors,
        note: 'Real native canvas + final Web Audio mix; no microphone or imported soundtrack. Fixed coast inspection preset, not journey proof. HUD only in screenshots; this recording is not a performance benchmark.'
      },
      null,
      2
    ) + '\n'
  )
  console.log(
    JSON.stringify({ bytes: bytes.length, samples: samples.length, errors })
  )
} finally {
  await browser.close()
}
