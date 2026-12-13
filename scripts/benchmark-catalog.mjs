// CPU-only microbenchmark. Real bounded catalogs + hypothetical scale probe.
// Same metadata, positions, effective velocities, ties and candidate policy.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import ts from 'typescript'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const source = await readFile(
  'src/features/graphics-lab/streaming.ts',
  'utf8'
)
const transformed = ts.transpileModule(source, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext
  }
})
const { regionBounds, regionId, distanceToRegion } = await import(
  'data:text/javascript;base64,' +
    Buffer.from(transformed.outputText).toString('base64')
)
const current = JSON.parse(
  await readFile('public/data/graphics-lab/regions/catalog.json', 'utf8')
)
const plan = JSON.parse(
  await readFile('docs/graphics-lab/district-46/plan.json', 'utf8')
)
const spec = (id) => ({
  id,
  bounds: regionBounds(...id.split(':').map(Number)),
  dependencies: [],
  bytes: 1
})
const catalogs = [
  { name: 'homologated', specs: current.regions },
  { name: 'proposed', specs: plan.cells.combined.map(spec) },
  {
    name: 'parser-limit',
    specs: Array.from({ length: 64 }, (_, i) =>
      spec(`${(i % 8) - 4}:${Math.floor(i / 8) - 4}`)
    )
  },
  {
    name: 'synthetic-not-runtime',
    specs: Array.from({ length: 4096 }, (_, i) =>
      spec(`${(i % 64) - 32}:${Math.floor(i / 64) - 32}`)
    )
  }
]
let ranks = 0
// Experimental cache deliberately stays OUT of the application: measurements
// below reject its allocation overhead at the proposed 22-cell scale.
function prioritizeRegions(
  specs,
  position,
  velocity,
  protectedIds,
  prefetch
) {
  const lead = Math.min(
      6,
      4 + Math.max(0, Math.hypot(velocity.x, velocity.z) - 4.5) * 1.3
    ),
    predicted = {
      x: position.x + velocity.x * lead,
      z: position.z + velocity.z * lead
    },
    scores = new Map(),
    candidates = []
  for (const spec of specs) {
    const rank = protectedIds.has(spec.id)
      ? -1000
      : Math.min(
          distanceToRegion(position, spec.bounds),
          distanceToRegion(predicted, spec.bounds)
        )
    scores.set(spec.id, rank)
    if (rank <= prefetch) candidates.push(spec)
  }
  candidates.sort(
    (a, b) =>
      scores.get(a.id) - scores.get(b.id) || a.id.localeCompare(b.id)
  )
  return { candidates }
}
function exhaustive(specs, position, velocity, protectedIds) {
  const lead = Math.min(
      6,
      4 + Math.max(0, Math.hypot(velocity.x, velocity.z) - 4.5) * 1.3
    ),
    predicted = {
      x: position.x + velocity.x * lead,
      z: position.z + velocity.z * lead
    },
    rank = (s) => {
      ranks++
      return protectedIds.has(s.id)
        ? -1000
        : Math.min(
            distanceToRegion(position, s.bounds),
            distanceToRegion(predicted, s.bounds)
          )
    }
  return specs
    .filter((s) => rank(s) <= 145)
    .sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id))
}
const positions = Array.from({ length: 128 }, (_, i) => {
  const position = { x: -20 - i * 2.8, z: -14 - i * 9.4 }
  return [position, { x: -1.5, z: -6 }, new Set([regionId(position)])]
})
const rows = []
for (const catalog of catalogs) {
  ranks = 0
  for (const args of positions) {
    assert.deepEqual(
      prioritizeRegions(catalog.specs, ...args, 145).candidates.map(
        (s) => s.id
      ),
      exhaustive(catalog.specs, ...args).map((s) => s.id)
    )
  }
  const oldRankEvaluations = ranks
  function measure(fn) {
    const values = []
    let checksum = 0
    for (let batch = 0; batch < 30; batch++) {
      const start = performance.now()
      for (const args of positions)
        checksum += fn(catalog.specs, ...args).length
      if (batch >= 5)
        values.push((performance.now() - start) / positions.length)
    }
    values.sort((a, b) => a - b)
    return {
      meanMs: values.reduce((a, b) => a + b, 0) / values.length,
      p95BatchMeanMs: values[Math.floor(values.length * 0.95)],
      checksum
    }
  }
  // Alternate order to limit a systematic cold/JIT advantage.
  const after = () =>
      measure((...args) => prioritizeRegions(...args, 145).candidates),
    before = () => measure(exhaustive),
    a = rows.length % 2 ? before() : after(),
    b = rows.length % 2 ? after() : before()
  rows.push({
    name: catalog.name,
    regions: catalog.specs.length,
    before: rows.length % 2 ? a : b,
    after: rows.length % 2 ? b : a,
    exhaustiveRankEvaluations: oldRankEvaluations,
    cachedRankEvaluations: catalog.specs.length * positions.length
  })
}
const result = {
  node: process.version,
  sourceSha256: createHash('sha256').update(source).digest('hex'),
  decision:
    'Keep exhaustive selection unchanged. Cache experiment rejected: slower at proposed scale; no runtime index justified.',
  method:
    '25 measured batches after 5 warm-up, 128 same route positions/batch; timings are batch means, not per-frame p95. No GPU. Synthetic 4096 exceeds runtime parser limits; no enlarged map.',
  rows
}
await mkdir('docs/playtests/issue-46', { recursive: true })
await writeFile(
  'docs/playtests/issue-46/catalog.json',
  JSON.stringify(result, null, 2) + '\n'
)
console.log(JSON.stringify(result, null, 2))
