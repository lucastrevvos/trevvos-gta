import {
  createLabData,
  parseElevation,
  parseGeography,
  type Bounds,
  type LabData
} from './geography'
import { createCoordinateSystem } from './coordinates'
import { regionBounds, type RegionSpec } from './streaming'
import { parseCoastalMask, type CoastalDomain } from './coast'

export interface CatalogRegion extends RegionSpec {
  file: string
  sha256: string
}
export interface RegionCatalog {
  dataset?: 'coastal'
  variant?: 'west'|'mainland'
  runtimeEnabled?:boolean
  capturedAt?: string
  coastalMask?: { bytes: number; sha256: string }
  schema: 1
  size: 256
  origin: [number, number]
  altitude: number
  bounds: Bounds
  bbox: [number, number, number, number]
  regions: CatalogRegion[]
}
export function parseCatalog(value: unknown, auditedMainland=false): RegionCatalog {
  if (!value || typeof value !== 'object')
    throw new Error('Catálogo inválido')
  const c = value as RegionCatalog
  if (
    (c.dataset !== undefined && c.dataset !== 'coastal') ||
    (c.variant !== undefined && ((c.variant !== 'west'&&!(c.variant==='mainland'&&auditedMainland&&c.runtimeEnabled===false))||c.dataset!=='coastal')) ||
    (c.capturedAt !== undefined && typeof c.capturedAt !== 'string') ||
    c.schema !== 1 ||
    c.size !== 256 ||
    !Array.isArray(c.origin) ||
    c.origin.length !== 2 ||
    !c.origin.every(Number.isFinite) ||
    !Number.isFinite(c.altitude) ||
    !Array.isArray(c.bbox) ||
    c.bbox.length !== 4 ||
    !c.bbox.every(Number.isFinite) ||
    !validBounds(c.bounds) ||
    !Array.isArray(c.regions) ||
    !c.regions.length ||
    c.regions.length > 64
  )
    throw new Error('Catálogo inválido')
  const ids = new Set<string>()
  for (const r of c.regions) {
    if (
      !r ||
      typeof r.id !== 'string' ||
      !/^-?\d+:-?\d+$/.test(r.id) ||
      ids.has(r.id) ||
      typeof r.file !== 'string' ||
      !/^-?\d+_-?\d+\.json$/.test(r.file) ||
      !/^[a-f0-9]{64}$/.test(r.sha256) ||
      !Number.isSafeInteger(r.bytes) ||
      r.bytes <= 0 ||
      r.bytes > 2 * 1024 * 1024 ||
      !Array.isArray(r.dependencies) ||
      !r.dependencies.every((id) => typeof id === 'string') ||
      !validBounds(r.bounds)
    )
      throw new Error('Região inválida')
    const [x, z] = r.id.split(':').map(Number),
      expected = regionBounds(x, z)
    if (
      Object.entries(expected).some(
        ([key, n]) => Math.abs(r.bounds[key as keyof Bounds] - n) > 1e-7
      )
    )
      throw new Error('Grade regional inválida')
    // The original local frame is intentionally bounded. Do not silently expand
    // this approximation to the entire island; reproject/rebase first.
    if (Math.max(...Object.values(r.bounds).map(Math.abs)) > (c.variant==='mainland'&&auditedMainland?2500:1500))
      throw new Error('Projeção exige nova validação')
    ids.add(r.id)
  }
  if (c.regions.some((r) => r.dependencies.some((id) => !ids.has(id))))
    throw new Error('Referência regional ausente')
  return c
}
const datasetFolder=(c:RegionCatalog)=>c.variant==='mainland'?'coastal-mainland':c.variant==='west'?'coastal-west':c.dataset==='coastal'?'coastal':'regions'
export async function loadCoastalDomain(
  c: RegionCatalog,
  signal: AbortSignal
): Promise<CoastalDomain | null> {
  if (c.dataset !== 'coastal') return null
  const spec = c.coastalMask
  if (
    !spec ||
    !Number.isSafeInteger(spec.bytes) ||
    spec.bytes < 1 ||
    spec.bytes > 500000 ||
    !/^[a-f0-9]{64}$/.test(spec.sha256)
  )
    throw Error('Manifesto costeiro inválido')
  const response = await fetch(`/data/graphics-lab/${datasetFolder(c)}/mask.json`, {
    signal,
    credentials: 'same-origin'
  })
  if (!response.ok) throw Error('Máscara costeira indisponível')
  const bytes = await response.arrayBuffer(),
    digest = Array.from(
      new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
      (v) => v.toString(16).padStart(2, '0')
    ).join('')
  if (bytes.byteLength !== spec.bytes || digest !== spec.sha256)
    throw Error('Integridade costeira inválida')
  signal.throwIfAborted()
  const value: unknown = JSON.parse(new TextDecoder().decode(bytes)),
    mask = parseCoastalMask(value)
  if (
    !value ||
    typeof value !== 'object' ||
    !('coast' in value) ||
    !Array.isArray(value.coast) ||
    value.coast.length > 10000 ||
    !value.coast.every(
      (e) =>
        Array.isArray(e) &&
        e.length === 2 &&
        e.every(
          (p) =>
            Array.isArray(p) &&
            p.length === 2 &&
            p.every((n) => typeof n === 'number' && Number.isFinite(n))
        )
    )
  )
    throw Error('Costa dirigida inválida')
  return { ...mask, coast: value.coast }
}
function validBounds(b: Bounds) {
  return (
    b &&
    ['minX', 'maxX', 'minZ', 'maxZ'].every((k) =>
      Number.isFinite(b[k as keyof Bounds])
    ) &&
    b.minX < b.maxX &&
    b.minZ < b.maxZ
  )
}
export async function loadCatalog(signal: AbortSignal) {
  const params=new URLSearchParams(window.location.search)
  const dataset=params.get('coast')==='off'?'regions':params.get('district')==='mainland'?'coastal-mainland':params.get('district')==='west'?'coastal-west':'coastal'
  const response = await fetch(
    `/data/graphics-lab/${dataset}/catalog.json`,
    {
      signal,
      credentials: 'same-origin'
    }
  )
  if (!response.ok) throw new Error('Catálogo indisponível')
  const bytes=await response.arrayBuffer()
  const auditedMainland=dataset==='coastal-mainland'
  if(auditedMainland){
    const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('')
    if(sha!=='0c4e6527dce4eeed8121786dfec06edec4228718433737e1ea097cc6f9a41509')throw Error('Catálogo continental não corresponde à aquisição auditada #129')
  }
  const catalog=parseCatalog(JSON.parse(new TextDecoder().decode(bytes)),auditedMainland)
  if((dataset==='coastal-mainland')!==(catalog.variant==='mainland')||(dataset==='coastal-west')!==(catalog.variant==='west'))throw Error('Variante regional divergente')
  return catalog
}
export function catalogData(c: RegionCatalog): LabData {
  return {
    geography: {
      schema: 1,
      origin: c.origin,
      bbox: c.bbox,
      capturedAt: c.capturedAt ?? '2026-12-12',
      source: 'OSM regional snapshot',
      license: 'ODbL-1.0',
      features: []
    },
    elevation: {
      size: 2,
      bbox: c.bbox,
      values: [c.altitude, c.altitude, c.altitude, c.altitude],
      originAltitude: c.altitude,
      source: 'Regional DEM'
    },
    coordinates: createCoordinateSystem({
      longitude: c.origin[0],
      latitude: c.origin[1],
      altitude: c.altitude
    }),
    bounds: c.bounds,
    ground: () => 0
  }
}
export async function loadRegion(
  spec: CatalogRegion,
  c: RegionCatalog,
  signal: AbortSignal
) {
  const response = await fetch(
    `/data/graphics-lab/${datasetFolder(c)}/${spec.file}`,
    {
      signal,
      credentials: 'same-origin'
    }
  )
  if (!response.ok) throw new Error('Região indisponível')
  const bytes = await response.arrayBuffer()
  if (bytes.byteLength !== spec.bytes)
    throw new Error('Tamanho regional divergente')
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    (n) => n.toString(16).padStart(2, '0')
  ).join('')
  if (hash !== spec.sha256) throw new Error('Integridade regional inválida')
  signal.throwIfAborted()
  const value: unknown = JSON.parse(new TextDecoder().decode(bytes))
  if (
    !value ||
    typeof value !== 'object' ||
    !('id' in value) ||
    value.id !== spec.id ||
    !('geography' in value) ||
    !('elevation' in value) ||
    !('owned' in value) ||
    !Array.isArray(value.owned) ||
    !value.owned.every((id) => typeof id === 'string')
  )
    throw new Error('Payload regional inválido')
  const geography = parseGeography(value.geography),
    elevation = parseElevation(value.elevation)
  const ownedIds = new Set<string>(value.owned)
  if (
    ownedIds.size !== value.owned.length ||
    [...ownedIds].some((id) => !geography.features.some((f) => f.id === id))
  )
    throw new Error('Propriedade regional inválida')
  if (
    geography.origin.some((n, i) => n !== c.origin[i]) ||
    elevation.originAltitude !== c.altitude
  )
    throw new Error('Origem regional divergente')
  const base = createLabData(
    { ...geography, bbox: elevation.bbox },
    elevation
  )
  const coast =
    c.dataset === 'coastal'
      ? parseCoastalMask('coast' in value ? value.coast : null)
      : undefined
  return { ...base, geography, bounds: spec.bounds, ownedIds, coast }
}
