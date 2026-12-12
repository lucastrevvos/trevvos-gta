import { readFile, writeFile } from 'node:fs/promises'
import { PNG } from 'playwright-core/lib/utilsBundle'
const output = 'docs/playtests/issue-32'
const before = JSON.parse(await readFile(`${output}/before-world.json`, 'utf8'))
const after = JSON.parse(await readFile(`${output}/after-world.json`, 'utf8'))
const collisionBefore = JSON.parse(
  await readFile(`${output}/before-collision-world.json`, 'utf8')
)
const rows = []
for (const sample of [...before.samples, ...collisionBefore.samples]) {
  const current = after.samples.find(
    (row) =>
      row.view === sample.view &&
      row.profile === sample.profile &&
      row.walk === sample.walk &&
      Boolean(row.collision) === Boolean(sample.collision)
  )
  if (!current) throw new Error('Missing comparable sample')
  const a = sample.measurement,
    b = current.measurement
  const positionEqual = Object.keys(a.position).every(
    (key) => Math.abs(a.position[key] - b.position[key]) < 1e-9
  )
  const cameraEqual = ['position', 'quaternion'].every((key) =>
    a.camera[key].every(
      (value, index) => Math.abs(value - b.camera[key][index]) < 1e-9
    )
  )
  if (!positionEqual || !cameraEqual)
    throw new Error(`Replay/camera mismatch: ${sample.view}/${sample.profile}`)
  let nearPixels = null
  if (
    !sample.walk &&
    ['cathedral', 'palace', 'figueira'].includes(sample.view)
  ) {
    const id = `${sample.view}-${sample.profile}`
    const left = PNG.sync.read(await readFile(`${output}/before-${id}.png`))
    const right = PNG.sync.read(await readFile(`${output}/after-${id}.png`))
    if (left.width !== right.width || left.height !== right.height)
      throw new Error('Viewport mismatch')
    let absolute = 0,
      changed = 0
    for (let y = 160; y < 480; y++)
      for (let x = 240; x < 1040; x++) {
        const offset = (y * left.width + x) * 4
        let different = false
        for (let c = 0; c < 3; c++) {
          const error = Math.abs(left.data[offset + c] - right.data[offset + c])
          absolute += error
          if (error > 3) different = true
        }
        if (different) changed++
      }
    nearPixels = {
      meanAbsoluteRgbError: absolute / (800 * 320 * 3),
      changedOver3Percent: (changed / (800 * 320)) * 100
    }
  }
  rows.push({
    view: sample.view,
    profile: sample.profile,
    walk: sample.walk,
    collision: Boolean(sample.collision),
    positionEqual,
    cameraEqual,
    nearPixels,
    triangleReduction: 1 - b.triangles / a.triangles,
    gpuReduction:
      a.gpuTime?.meanMs && b.gpuTime?.meanMs
        ? 1 - b.gpuTime.meanMs / a.gpuTime.meanMs
        : null,
    cpuRenderBefore: a.cpuRender.meanMs,
    cpuRenderAfter: b.cpuRender.meanMs
  })
}
await writeFile(
  `${output}/comparison.json`,
  JSON.stringify(
    {
      note: 'Same fixed replay/cameras, tolerance 1e-9; RGB MAE central architectural ROI x240 y160 w800 h320, scale 0..255. Images are unedited. Supporting evidence, not architectural/visual acceptance. PNG decoder supplied by installed Playwright; no additional dependency.',
      rows
    },
    null,
    2
  ) + '\n'
)
console.log(JSON.stringify(rows))
