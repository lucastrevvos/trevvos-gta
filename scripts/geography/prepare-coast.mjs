import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import pc from 'polygon-clipping'
import { coastMask, inside, contains } from './coast-topology.mjs'
const mainland=process.argv.includes('--mainland')
const west = mainland||process.argv.includes('--west')
const mainlandCache='scripts/geography/cache/mainland'
const root = mainland?'public/data/graphics-lab/coastal-mainland':west?'public/data/graphics-lab/coastal-west':'public/data/graphics-lab/coastal',
  check = process.argv.includes('--check')
const read = async (path) => JSON.parse(await readFile(path, 'utf8'))
const sourcePath=mainland?mainlandCache+'/source.json':'scripts/geography/district-source.json'
const source = await read(sourcePath),
  core = await read('scripts/geography/centro-source.json'),
  dem = await read('scripts/geography/district-dem.json'),
  plan = await read('docs/graphics-lab/district-46/plan.json'),
  previous = await read('public/data/graphics-lab/regions/catalog.json')
const hash = (data) => createHash('sha256').update(data).digest('hex'),
  encode = (value) => Buffer.from(JSON.stringify(value) + '\n'),
  origin = previous.origin,
  rad = Math.PI / 180,
  e2 = 0.00669437999014,
  sin = Math.sin(origin[1] * rad),
  d = Math.sqrt(1 - e2 * sin * sin),
  east = (6378137 / d) * Math.cos(origin[1] * rad) * rad,
  north = ((6378137 * (1 - e2)) / d ** 3) * rad,
  local = (p) =>
    [(p[0] - origin[0]) * east, -(p[1] - origin[1]) * north].map((n) =>
      Number(n.toFixed(6))
    ),
  geo = (x, z) => [origin[0] + x / east, origin[1] - z / north],
  rect = (b) => [
    [
      [b[0], b[1]],
      [b[2], b[1]],
      [b[2], b[3]],
      [b[0], b[3]],
      [b[0], b[1]]
    ]
  ],
  points = (f) =>
    f.geometry.type === 'Point'
      ? [f.geometry.coordinates]
      : f.geometry.type === 'LineString'
        ? f.geometry.coordinates
        : f.geometry.coordinates.flat(),
  bounds = (f) => {
    const ps = points(f).map(local)
    return [
      Math.min(...ps.map((p) => p[0])),
      Math.min(...ps.map((p) => p[1])),
      Math.max(...ps.map((p) => p[0])),
      Math.max(...ps.map((p) => p[1]))
    ]
  },
  touches = (a, b, h = 0) =>
    a[0] - h <= b[2] &&
    a[2] + h >= b[0] &&
    a[1] - h <= b[3] &&
    a[3] + h >= b[1],
  cell = (id) => {
    const [x, z] = id.split(':').map(Number)
    return [x * 256 - 128, z * 256 - 128, x * 256 + 128, z * 256 + 128]
  }
const preflight=mainland?await read(mainlandCache+'/preflight.json'):null
if(mainland&&(preflight.runtimeEnabled!==false||preflight.sourceSha256!==hash(await readFile(sourcePath))||preflight.demSha256!==hash(await readFile(mainlandCache+'/dem.json'))||preflight.maxEnuErrorMeters>1||preflight.maxDistanceErrorMeters>1))throw Error('Mainland preflight mismatch')
const frame = [mainland?-2560:west?-1536:-768, -1536, 512, 512],
  coast = source.ways
    .filter((w) => w.tags.natural === 'coastline')
    .map((w) => w.nodes.map((n) => local(source.nodes[n]))),
  mask = coastMask(coast, frame, [{ point: [0, 0], kind: 'land' }]),
  ways = new Map(source.ways.map((w) => [w.id, w]))
function rings(members) {
  const parts = members.map((m) => {
      const w = ways.get('way/' + m.ref)
      if (!w) throw Error('Missing relation member ' + m.ref)
      return [...w.nodes]
    }),
    result = []
  while (parts.length) {
    let p = parts.shift()
    while (p[0] !== p.at(-1)) {
      const matches = parts
        .map((q, i) => ({ q, i }))
        .filter(({ q }) => q[0] === p.at(-1) || q.at(-1) === p.at(-1))
      if (matches.length !== 1) throw Error('Unresolved relation ring')
      const { q, i } = matches[0]
      parts.splice(i, 1)
      p = p.concat((q[0] === p.at(-1) ? q : q.toReversed()).slice(1))
    }
    result.push(p.map((n) => source.nodes[n]))
  }
  return result
}
const features = new Map(core.geography.features.map((f) => [f.id, f])),
  members = new Set(),
  unresolved = []
for (const relation of source.relations) {
  try {
    const outers = rings(
        relation.members.filter(
          (m) => m.type === 'way' && m.role !== 'inner'
        )
      ),
      holes = rings(
        relation.members.filter(
          (m) => m.type === 'way' && m.role === 'inner'
        )
      )
    if (relation.tags.natural === 'water') {
      const water = outers.map((r) => [
          r.map(local),
          ...holes
            .filter((h) => inside(local(h[0]), r.map(local)))
            .map((h) => h.map(local))
        ]),
        clipped = pc.intersection(water, rect(frame))
      if (clipped.length) {
        mask.land = pc.difference(mask.land, clipped)
        mask.water = pc.union(mask.water, clipped)
      }
    } else if (relation.tags.building && !features.has(relation.id)) {
      outers.forEach((r, i) => {
        const id =
          outers.length === 1 ? relation.id : `${relation.id}/outer/${i}`
        features.set(id, {
          id,
          version: relation.version,
          tags: { ...relation.tags, 'source:relation': relation.id },
          geometry: {
            type: 'Polygon',
            coordinates: [
              r,
              ...holes.filter((h) => inside(local(h[0]), r.map(local)))
            ]
          }
        })
      })
    }
    relation.members
      .filter((m) => m.type === 'way')
      .forEach((m) => members.add('way/' + m.ref))
  } catch (error) {
    unresolved.push({ id: relation.id, error: String(error) })
    throw error
  }
}
for (const w of source.ways) {
  if (
    features.has(w.id) ||
    members.has(w.id) ||
    w.tags.natural === 'coastline'
  )
    continue
  const ps = w.nodes.map((n) => source.nodes[n]),
    closed = ps.length > 3 && w.nodes[0] === w.nodes.at(-1),
    polygon = closed && (!w.tags.highway || w.tags.area === 'yes')
  features.set(w.id, {
    id: w.id,
    version: w.version,
    tags: w.tags,
    geometry: {
      type: polygon ? 'Polygon' : 'LineString',
      coordinates: polygon ? [ps] : ps
    }
  })
}
const priorOwners = new Map()
// Transverse pedestrian clearance only at actual, same-grade OSM junctions.
const crossings = []
for (const restricted of source.ways.filter(
  (w) => w.tags.foot === 'no' && w.tags.highway === 'cycleway'
)) {
  const nodes = new Set(restricted.nodes)
  for (const foot of source.ways.filter(
    (w) =>
      ['footway', 'pedestrian', 'path'].includes(w.tags.highway) &&
      w.tags.foot !== 'no' &&
      !['private', 'no'].includes(w.tags.access)
  )) {
    if (
      (foot.tags.layer ?? '0') !== (restricted.tags.layer ?? '0') ||
      (foot.tags.bridge ?? 'no') !== (restricted.tags.bridge ?? 'no') ||
      (foot.tags.tunnel ?? 'no') !== (restricted.tags.tunnel ?? 'no')
    )
      continue
    for (let i = 0; i < foot.nodes.length; i++)
      if (nodes.has(foot.nodes[i]))
        for (const j of [i - 1, i + 1]) {
          if (j < 0 || j >= foot.nodes.length) continue
          const a = local(source.nodes[foot.nodes[i]]),
            end = local(source.nodes[foot.nodes[j]]),
            len = Math.hypot(end[0] - a[0], end[1] - a[1]),
            t = Math.min(1, 8 / (len || 1)),
            b = [a[0] + (end[0] - a[0]) * t, a[1] + (end[1] - a[1]) * t],
            nx = -(b[1] - a[1]) / (len * t || 1),
            nz = (b[0] - a[0]) / (len * t || 1)
          const polygon = [
            [
              [a[0] + nx, a[1] + nz],
              [b[0] + nx, b[1] + nz],
              [b[0] - nx, b[1] - nz],
              [a[0] - nx, a[1] - nz],
              [a[0] + nx, a[1] + nz]
            ]
          ]
          crossings.push({
            node: foot.nodes[i],
            restricted: restricted.id,
            footway: foot.id,
            polygon
          })
          if (j === i - 1 || i === 0) {
            const ring = Array.from({ length: 25 }, (_, k) => [
              Number((a[0] + Math.cos((k * Math.PI) / 12)).toFixed(6)),
              Number((a[1] + Math.sin((k * Math.PI) / 12)).toFixed(6))
            ])
            crossings.push({
              node: foot.nodes[i],
              restricted: restricted.id,
              footway: foot.id,
              polygon: [ring]
            })
          }
        }
  }
}
for (const spec of previous.regions) {
  const payload = await read(
    'public/data/graphics-lab/regions/' + spec.file
  )
  payload.owned.forEach((id) => priorOwners.set(id, spec.id))
}
if(west){
  const old=await read('public/data/graphics-lab/coastal/catalog.json')
  for(const spec of old.regions){const payload=await read('public/data/graphics-lab/coastal/'+spec.file);payload.owned.forEach(id=>priorOwners.set(id,spec.id))}
  Object.assign(dem.heights,(await read('public/data/graphics-lab/coastal-west/west-dem.json')).heights)
}
if(mainland){
  const old=await read('public/data/graphics-lab/coastal-west/catalog.json')
  for(const spec of old.regions){
    const payload=await read('public/data/graphics-lab/coastal-west/'+spec.file)
    payload.owned.forEach(id=>priorOwners.set(id,spec.id))
    for(const feature of payload.geography.features)features.set(feature.id,feature)
  }
  Object.assign(dem.heights,(await read(mainlandCache+'/dem.json')).heights)
}
const ids = mainland?preflight.cells:west?[...plan.cells.combined,'-3:-1','-3:-2','-4:-1','-4:-2','-5:-1','-5:-2','-3:0','-4:0']:plan.cells.combined,
  boxes = new Map(ids.map((id) => [id, cell(id)])),
  fs = [...features.values()].sort((a, b) =>
    a.id.localeCompare(b.id, 'en')
  ),
  extent = [
    mainland?-2432:west?-1408:previous.bounds.minX,
    -1408,
    previous.bounds.maxX,
    previous.bounds.maxZ
  ],
  relevant = fs
    .map((f) => ({ f, b: bounds(f) }))
    .filter(({ b }) => ids.some((id) => touches(b, boxes.get(id), 12)))
function owner({ f, b }) {
  if (priorOwners.has(f.id)) return priorOwners.get(f.id)
  const canonical = `${Math.floor(((b[0] + b[2]) / 2 + 128) / 256)}:${Math.floor(((b[1] + b[3]) / 2 + 128) / 256)}`
  return boxes.has(canonical)
    ? canonical
    : (ids.filter((id) => touches(b, boxes.get(id))).sort()[0] ?? null)
}
async function output(name, value) {
  const data = encode(value)
  if (check) {
    if (!(await readFile(root + '/' + name)).equals(data))
      throw Error('Non-reproducible coast file ' + name)
  } else {
    await mkdir(root, { recursive: true })
    await writeFile(root + '/' + name, data)
  }
  return { bytes: data.length, sha256: hash(data) }
}
const waterLevels = mask.water.map((poly) => {
  if (
    poly[0].some(
      (p) =>
        p[0] === frame[0] ||
        p[0] === frame[2] ||
        p[1] === frame[1] ||
        p[1] === frame[3]
    )
  )
    return 0
  const heights = poly[0].map(([x, z]) => {
    const key = `${Math.round(x / 4) * 4}:${Math.round(z / 4) * 4}`
    const h = core.dem.heights[key] ?? dem.heights[key]
    if (!Number.isFinite(h))
      throw Error('Missing inland water datum ' + key)
    return h
  })
  return Number((Math.min(...heights) - 0.06).toFixed(6))
})
const maskBytes = await output('mask.json', {
  schema: 1,
  frame,
  land: mask.land,
  water: mask.water,
  unknown: mask.unknown,
  waterLevels,
  coast: coast
    .flatMap((line) => line.slice(1).map((p, i) => [line[i], p]))
    .filter((s) =>
      touches(
        [
          Math.min(...s.map((p) => p[0])),
          Math.min(...s.map((p) => p[1])),
          Math.max(...s.map((p) => p[0])),
          Math.max(...s.map((p) => p[1]))
        ],
        frame
      )
    ),
  note: 'Directed OSM faces clipped at computational domain edges; domain edges are not coast. No DEM-based coast inference. Incomplete topology fails generation.'
})
const catalog = []
if(west){
  for(const id of ids){const b=boxes.get(id);if(Math.max(...b.map(Math.abs))>(mainland?2500:1500))throw Error('West cell exceeds validated local envelope '+id)}
  const target=local(source.nodes['7173332269'])
  if(!contains(mask.land,target))throw Error('Bridge approach is not on mapped land')
}
for (const id of ids) {
  const b = boxes.get(id),
    selected = relevant.filter((item) => touches(item.b, b, 12)),
    bbox = [...geo(b[0], b[3]), ...geo(b[2], b[1])],
    eb = [b[0] - 128, b[1] - 128, b[2] + 128, b[3] + 128],
    values = []
  for (let z = eb[3]; z >= eb[1]; z -= 4)
    for (let x = eb[0]; x <= eb[2]; x += 4) {
      const key = `${x}:${z}`,
        h = core.dem.heights[key] ?? dem.heights[key]
      if (!Number.isFinite(h)) throw Error('Missing pinned DEM ' + key)
      values.push(h)
    }
  const land = pc.intersection(mask.land, rect(b)),
    clippedWater = mask.water.flatMap((poly, i) =>
      pc
        .intersection([poly], rect(b))
        .map((p) => ({ polygon: p, level: waterLevels[i] }))
    ),
    water = clippedWater.map((w) => w.polygon),
    unknown = pc.intersection(mask.unknown, rect(b)),
    payload = {
      schema: 1,
      id,
      bounds: { minX: b[0], minZ: b[1], maxX: b[2], maxZ: b[3] },
      geography: {
        ...core.geography,
        source: source.source,
        capturedAt: source.capturedDateUTC,
        coreSource: core.geography.source,
        bbox,
        features: selected.map((s) => s.f)
      },
      elevation: {
        size: 129,
        bbox: [...geo(eb[0], eb[3]), ...geo(eb[2], eb[1])],
        values,
        source: core.dem.source,
        originAltitude: previous.altitude
      },
      owned: selected.filter((s) => owner(s) === id).map((s) => s.f.id),
      references: selected
        .filter((s) => owner(s) !== id)
        .map((s) => ({
          id: s.f.id,
          owner: owner(s),
          sourceOwner:
            'bbox-centre; prior core owner authoritative; boundary delegation never relocates geometry'
        })),
      coast: {
        land,
        water,
        unknown,
        waterLevels: clippedWater.map((w) => w.level),
        crossings: crossings.filter((p) => {
          const ps = p.polygon.flat()
          return touches(
            [
              Math.min(...ps.map((v) => v[0])),
              Math.min(...ps.map((v) => v[1])),
              Math.max(...ps.map((v) => v[0])),
              Math.max(...ps.map((v) => v[1]))
            ],
            b,
            12
          )
        })
      }
    }
  const file = id.replace(':', '_') + '.json',
    meta = await output(file, payload)
  catalog.push({
    id,
    bounds: payload.bounds,
    file,
    ...meta,
    dependencies: []
  })
}
await output('catalog.json', {
  schema: 1,
  size: 256,
  dataset: 'coastal',
  capturedAt: source.capturedDateUTC,
  origin,
  altitude: previous.altitude,
  bbox: [...geo(extent[0], extent[3]), ...geo(extent[2], extent[1])],
  bounds: {
    minX: extent[0],
    minZ: extent[1],
    maxX: extent[2],
    maxZ: extent[3]
  },
  regions: catalog,
  coastalMask: maskBytes,
  sourceSha256: hash(
    await readFile(sourcePath)
  ),
  ...(west?{westDemSha256:hash(await readFile('public/data/graphics-lab/coastal-west/west-dem.json'))}:{}),
  canonicalDemSha256: hash(
    await readFile('scripts/geography/district-dem.json')
  ),
  coreSourceSha256: hash(
    await readFile('scripts/geography/centro-source.json')
  ),
  runtimeEnabled: !mainland,
  ...(mainland?{variant:'mainland',preflightSha256:hash(await readFile(mainlandCache+'/preflight.json')),mainlandDemSha256:preflight.demSha256}:west?{variant:'west'}:{}),
  unresolved,
  note: mainland?'Candidate only: do not activate until mainland approach and elevated deck integration are validated.':west?'Experimental 30-cell west catalog; bridge deck not supported.': 'Finite planned 22-cell pilot. Water/unknown/gaps guarded. Activated after native foot round trip Praça XV–north shore: 3295.868 m, one page navigation, zero JS errors, peak six leases. No cycling route to the shore homologated.'
})
console.log(
  JSON.stringify({
    regions: catalog.length,
    bytes: catalog.reduce((s, r) => s + r.bytes, 0),
    maskBytes: maskBytes.bytes,
    faces: {
      land: mask.land.length,
      water: mask.water.length,
      unknown: mask.unknown.length
    },
    features: relevant.length
  })
)
