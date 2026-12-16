import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import pc from 'polygon-clipping'
import {contains} from './coast-topology.mjs'

const oldRoot='public/data/graphics-lab/coastal-west'
const root='public/data/graphics-lab/coastal-mainland'
const cache='scripts/geography/cache/mainland'
const read=async p=>JSON.parse(await readFile(p,'utf8'))
const hash=b=>createHash('sha256').update(b).digest('hex')
const old=await read(oldRoot+'/catalog.json'),catalog=await read(root+'/catalog.json')
const mask=await read(root+'/mask.json'),source=await read(cache+'/source.json')
const preflight=await read(cache+'/preflight.json')
assert.equal(catalog.runtimeEnabled,false)
assert.equal(catalog.variant,'mainland')
assert.equal(catalog.regions.length,38)
assert.deepEqual(catalog.origin,old.origin)
assert.equal(catalog.altitude,old.altitude)
assert.equal(catalog.sourceSha256,hash(await readFile(cache+'/source.json')))
assert.equal(catalog.preflightSha256,hash(await readFile(cache+'/preflight.json')))
assert.equal(catalog.mainlandDemSha256,hash(await readFile(cache+'/dem.json')))
assert.equal(hash(await readFile(root+'/mask.json')),catalog.coastalMask.sha256)
const owners=new Map(),features=new Map(),payloads=new Map(),samples=new Map()
for(const r of catalog.regions){
  const bytes=await readFile(root+'/'+r.file),p=JSON.parse(bytes)
  assert.equal(bytes.length,r.bytes);assert.equal(hash(bytes),r.sha256)
  assert.equal(p.id,r.id);assert.deepEqual(p.bounds,r.bounds)
  assert.equal(p.elevation.size,129)
  assert.equal(p.elevation.values.length,129**2)
  assert.equal(p.elevation.originAltitude,catalog.altitude)
  assert.ok(p.elevation.values.every(Number.isFinite))
  assert.equal(pc.intersection(p.coast.land,p.coast.water).length,0)
  assert.equal(pc.intersection(p.coast.land,p.coast.unknown).length,0)
  assert.equal(pc.intersection(p.coast.water,p.coast.unknown).length,0)
  for(const f of p.geography.features){
    if(features.has(f.id))assert.deepEqual(features.get(f.id),f)
    else features.set(f.id,f)
  }
  for(const id of p.owned){
    assert.ok(!owners.has(id),'Duplicate owner '+id)
    owners.set(id,r.id)
    assert.ok(p.geography.features.some(f=>f.id===id))
  }
  // Every tile shares the exact pinned canonical 4m lattice in its halo.
  for(let row=0;row<129;row++)for(let col=0;col<129;col++){
    const x=r.bounds.minX-128+4*col,z=r.bounds.maxZ+128-4*row
    const key=x+':'+z,value=p.elevation.values[row*129+col]
    if(samples.has(key))assert.equal(samples.get(key),value,'DEM mismatch '+key)
    else samples.set(key,value)
  }
  payloads.set(r.id,p)
}
for(const r of old.regions){
  const a=await read(oldRoot+'/'+r.file),b=payloads.get(r.id)
  assert.ok(b,'Old region missing '+r.id)
  assert.deepEqual(a.elevation,b.elevation)
  for(const id of a.owned)assert.equal(owners.get(id),r.id)
  for(const f of a.geography.features)assert.deepEqual(features.get(f.id),f)
}
const rad=Math.PI/180,lat=catalog.origin[1]*rad,e2=.00669437999014,d=Math.sqrt(1-e2*Math.sin(lat)**2)
const E=6378137/d*Math.cos(lat)*rad,N=6378137*(1-e2)/d**3*rad
const local=p=>[(p[0]-catalog.origin[0])*E,-(p[1]-catalog.origin[1])*N]
function ground(p){
  const [x,z]=p,region=payloads.get(Math.floor((x+128)/256)+':'+Math.floor((z+128)/256))
  if(!region)return null
  const u=(x-region.bounds.minX+128)/4,v=(region.bounds.maxZ+128-z)/4
  const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,values=region.elevation.values
  if(i<0||i>=128||j<0||j>=128)return null
  return (values[j*129+i]*(1-a)+values[j*129+i+1]*a)*(1-b)+(values[(j+1)*129+i]*(1-a)+values[(j+1)*129+i+1]*a)*b
}
function surveyEndpoint(p){
  const q=local(p)
  return {geo:p,local:q,tile:Math.floor((q[0]+128)/256)+':'+Math.floor((q[1]+128)/256),onMappedLand:contains(mask.land,q),groundAbsoluteMeters:ground(q)}
}
const bridge=source.ways.find(w=>w.id==='way/687688904')
assert.ok(bridge)
const endpoints=[source.nodes[bridge.nodes[0]],source.nodes[bridge.nodes.at(-1)]].sort((a,b)=>b[0]-a[0]).map(surveyEndpoint)
const report={status:'candidate-audited-not-activated',regions:catalog.regions.length,uniqueFeatures:features.size,uniqueOwners:owners.size,canonicalSamples:samples.size,projection:preflight,endpoints,landingsReady:endpoints.every(p=>p.onMappedLand&&Number.isFinite(p.groundAbsoluteMeters)),runtimeEnabled:false,limitations:['DEM is approximate terrain, not bridge deck elevation','Endpoint sample alone does not validate transition grade or structural clearance','No playable connection or real-world routing claim']}
await writeFile(cache+'/audit.json',JSON.stringify(report,null,2)+'\n')
console.log(JSON.stringify(report,null,2))
