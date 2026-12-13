import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import {
  SOUND_ASSETS,
  SOUND_SAMPLE_RATE,
  synthesizeSound
} from '../src/features/graphics-lab/soundAssets.ts'

const files = []
for (const [kind, spec] of Object.entries(SOUND_ASSETS)) {
  const hash = createHash('sha256')
  let bytes = 0
  for (let channel = 0; channel < spec.channels; channel++) {
    const pcm = synthesizeSound(kind, channel)
    let sum = 0,
      square = 0,
      peak = 0
    for (const value of pcm) {
      if (!Number.isFinite(value))
        throw new Error(`${kind}: non-finite PCM`)
      sum += value
      square += value * value
      peak = Math.max(peak, Math.abs(value))
    }
    if (
      peak > 0.781 ||
      peak < (kind.startsWith('step') ? 0.2 : 0.5) ||
      Math.abs(sum / pcm.length) > 0.00001 ||
      square / pcm.length < 0.0001
    )
      throw new Error(`${kind}: invalid peak/DC/energy`)
    hash.update(Buffer.from(pcm.buffer))
    bytes += pcm.byteLength
  }
  files.push({
    id: kind,
    ...spec,
    pcmBytes: bytes,
    sha256: hash.digest('hex')
  })
}
const manifest = {
  author: 'Trevvos GTA contributors',
  license: 'MIT',
  licenseFile: 'docs/graphics-lab/sound-LICENSE.txt',
  origin:
    'Original deterministic synthesis in src/features/graphics-lab/soundAssets.ts; no external recordings, textures or samples',
  format:
    'Float32 PCM generated locally on opt-in; no downloaded audio files',
  sampleRate: SOUND_SAMPLE_RATE,
  totalPcmBytes: files.reduce((sum, item) => sum + item.pcmBytes, 0),
  files
}
const path = new URL(
  '../docs/graphics-lab/sound-assets-41.json',
  import.meta.url
)
if (process.argv.includes('--write'))
  await writeFile(path, JSON.stringify(manifest, null, 2) + '\n')
else {
  const expected = JSON.parse(await readFile(path, 'utf8'))
  // Small libm differences across platforms may affect Float32 hashes. Manifest
  // hashes identify this reference export; invariant sizes/energy are portable.
  const sizes = (value) =>
    JSON.stringify(
      value.files.map((entry) => ({
        id: entry.id,
        seconds: entry.seconds,
        channels: entry.channels,
        pcmBytes: entry.pcmBytes
      }))
    )
  if (
    sizes(expected) !== sizes(manifest) ||
    expected.totalPcmBytes !== manifest.totalPcmBytes
  )
    throw new Error('Sound manifest mismatch')
}
console.log(
  `${files.length} original procedural assets verified; ${manifest.totalPcmBytes} bytes PCM`
)
