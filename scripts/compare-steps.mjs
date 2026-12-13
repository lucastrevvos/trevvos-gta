import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, writeFile, unlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import * as current from '../src/features/graphics-lab/soundAssets.ts'

const baseline = execFileSync(
  'git',
  ['show', '5b9714a:src/features/graphics-lab/soundAssets.ts'],
  { encoding: 'utf8' }
)
const file = join(tmpdir(), `trevvos-step-before-43-${process.pid}.ts`)
await writeFile(file, baseline)
const output = 'docs/playtests/issue-43'
await mkdir(output, { recursive: true })
try {
  const before = await import(pathToFileURL(file).href),
    rate = current.SOUND_SAMPLE_RATE,
    comparisons = []
  const approvedBuffers = {}
  for (const [kind, spec] of Object.entries(current.SOUND_ASSETS)) {
    if (kind.startsWith('step')) continue
    const hashes = [before, current].map((module) => {
      const hash = createHash('sha256')
      for (let channel = 0; channel < spec.channels; channel++)
        hash.update(
          new Uint8Array(module.synthesizeSound(kind, channel).buffer)
        )
      return hash.digest('hex')
    })
    if (hashes[0] !== hashes[1])
      throw new Error(`Approved sound changed: ${kind}`)
    approvedBuffers[kind] = hashes[1]
  }
  for (const [name, module] of [
    ['before', before],
    ['after', current]
  ]) {
    const pcm = new Float32Array(rate * 8),
      hashes = {}
    for (const kind of ['step0', 'step1', 'step2'])
      hashes[kind] = createHash('sha256')
        .update(new Uint8Array(module.synthesizeSound(kind).buffer))
        .digest('hex')
    let count = 0
    for (const [start, cadence, gain] of [
      [0, 0.44, 0.44],
      [4, 1 / 3, name === 'before' ? 0.58 : 0.5]
    ])
      for (let time = start + 0.25; time < start + 3.8; time += cadence) {
        const step = module.synthesizeSound(`step${count++ % 3}`),
          offset = Math.round(time * rate)
        for (let i = 0; i < step.length && offset + i < pcm.length; i++)
          pcm[offset + i] += step[i] * gain * 0.45 * 0.6
      }
    const wav = Buffer.alloc(44 + pcm.length * 2)
    wav.write('RIFF')
    wav.writeUInt32LE(wav.length - 8, 4)
    wav.write('WAVEfmt ', 8)
    wav.writeUInt32LE(16, 16)
    wav.writeUInt16LE(1, 20)
    wav.writeUInt16LE(1, 22)
    wav.writeUInt32LE(rate, 24)
    wav.writeUInt32LE(rate * 2, 28)
    wav.writeUInt16LE(2, 32)
    wav.writeUInt16LE(16, 34)
    wav.write('data', 36)
    wav.writeUInt32LE(pcm.length * 2, 40)
    pcm.forEach((value, index) =>
      wav.writeInt16LE(
        Math.round(Math.max(-1, Math.min(1, value)) * 32767),
        44 + index * 2
      )
    )
    await writeFile(`${output}/steps-${name}.wav`, wav)
    comparisons.push({ name, hashes, bytes: wav.length, duration: 8 })
  }
  await writeFile(
    `${output}/steps-comparison.json`,
    JSON.stringify(
      {
        baseline: '5b9714a',
        source: 'Original procedural MIT; no recordings',
        master: 0.45,
        motion: 0.6,
        approvedBuffers,
        note: 'Same master and bus; 0–4 s walk, 4–8 s run. No loudness normalization. The reduced impact peak and run gain are intentional; human listening required.',
        comparisons
      },
      null,
      2
    ) + '\n'
  )
  console.log(
    'Before/after steps exported at identical master/bus volume; approved ambient/bicycle samples unchanged.'
  )
} finally {
  await unlink(file)
}
