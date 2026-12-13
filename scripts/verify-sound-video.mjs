import { chromium } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
const output = process.argv[2] ?? 'docs/playtests/issue-41'
const file = `${output}/soundscape.webm`
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  const result = await page.evaluate(
    async (encoded) => {
      const data = Uint8Array.from(globalThis.atob(encoded), (character) =>
        character.charCodeAt(0)
      )
      const context = new globalThis.AudioContext()
      try {
        const audio = await context.decodeAudioData(data.buffer),
          pcm = audio.getChannelData(0)
        let sum = 0,
          peak = 0
        for (const value of pcm) {
          sum += value * value
          peak = Math.max(peak, Math.abs(value))
        }
        return {
          duration: audio.duration,
          channels: audio.numberOfChannels,
          sampleRate: audio.sampleRate,
          rms: Math.sqrt(sum / pcm.length),
          peak
        }
      } finally {
        await context.close()
      }
    },
    (await readFile(file)).toString('base64')
  )
  if (result.duration < 20 || result.rms < 0.001 || result.peak >= 1)
    throw new Error('Invalid, silent or clipped captured audio')
  await writeFile(
    `${output}/video-audio.json`,
    JSON.stringify(result, null, 2) + '\n'
  )
  console.log(JSON.stringify(result))
} finally {
  await browser.close()
}
