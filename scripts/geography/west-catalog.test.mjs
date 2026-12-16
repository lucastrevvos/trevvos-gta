import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import pc from 'polygon-clipping'
import {contains} from './coast-topology.mjs'

const root='public/data/graphics-lab/coastal-west',oldRoot='public/data/graphics-lab/coastal'
const read=p=>JSON.parse(readFileSync(p,'utf8'))
const old=read(oldRoot+'/catalog.json'),catalog=read(root+'/catalog.json'),mask=read(root+'/mask.json')
const ids=new Set(catalog.regions.map(r=>r.id))
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const owners=new Map()
test('30 cells preserve old geography, datum and ownership with verified bytes',()=>{
  assert.equal(catalog.variant,'west')
  assert.equal(ids.size,30)
  assert.deepEqual(catalog.origin,old.origin)
  assert.equal(catalog.altitude,old.altitude)
  for(const r of catalog.regions){
    const bytes=readFileSync(root+'/'+r.file),p=JSON.parse(bytes)
    assert.equal(bytes.length,r.bytes);assert.equal(digest(bytes),r.sha256)
    assert.ok(Math.max(...Object.values(r.bounds).map(Math.abs))<=1500)
    assert.equal(p.elevation.size,129);assert.equal(p.elevation.values.length,129**2)
    assert.ok(p.elevation.values.every(Number.isFinite))
    assert.equal(pc.intersection(p.coast.land,p.coast.water).length,0)
    assert.equal(pc.intersection(p.coast.land,p.coast.unknown).length,0)
    for(const id of p.owned){assert.ok(!owners.has(id),'duplicate owner '+id);owners.set(id,r.id)}
  }
  for(const r of old.regions){
    assert.ok(ids.has(r.id))
    const a=read(oldRoot+'/'+r.file),b=read(root+'/'+r.file)
    assert.deepEqual(b.elevation,a.elevation)
    for(const id of a.owned)assert.equal(owners.get(id),r.id)
  }
  const bytes=readFileSync(root+'/mask.json')
  assert.equal(bytes.length,catalog.coastalMask.bytes)
  assert.equal(digest(bytes),catalog.coastalMask.sha256)
})
test('an arcade ground-road graph reaches the island-side bridge approach',()=>{
  const source=read('scripts/geography/district-source.json'),rad=Math.PI/180
  const lat=catalog.origin[1]*rad,e2=.00669437999014,d=Math.sqrt(1-e2*Math.sin(lat)**2)
  const E=6378137/d*Math.cos(lat)*rad,N=6378137*(1-e2)/d**3*rad
  const local=p=>[(p[0]-catalog.origin[0])*E,-(p[1]-catalog.origin[1])*N]
  const nodes=new Map(),graph=new Map()
  const classes=new Set(['primary','secondary','tertiary','residential','unclassified','living_street','service'])
  function pos(id){if(!nodes.has(id))nodes.set(id,local(source.nodes[id]));return nodes.get(id)}
  function supported(p){return ids.has(Math.floor((p[0]+128)/256)+':'+Math.floor((p[1]+128)/256))&&contains(mask.land,p)}
  function link(a,b){if(!graph.has(a))graph.set(a,[]);graph.get(a).push(b)}
  for(const w of source.ways){
    if(!classes.has(w.tags.highway)||['no','private'].includes(w.tags.access)||w.tags.bridge==='yes'||w.tags.tunnel==='yes'||Number(w.tags.layer??0)!==0)continue
    for(let i=1;i<w.nodes.length;i++){
      const a=w.nodes[i-1],b=w.nodes[i],p=pos(a),q=pos(b)
      const n=Math.max(1,Math.ceil(Math.hypot(p[0]-q[0],p[1]-q[1])))
      if(!Array.from({length:n+1},(_,j)=>supported([p[0]+(q[0]-p[0])*j/n,p[1]+(q[1]-p[1])*j/n])).every(Boolean))continue
      // Arcade free driving: undirected graph, not a legal turn/oneway route.
      link(a,b);link(b,a)
    }
  }
  const destination='7173332269',queue=[...graph.keys()].filter(id=>Math.hypot(...pos(id))<100),seen=new Set(queue)
  for(let i=0;i<queue.length;i++)for(const id of graph.get(queue[i])??[])if(!seen.has(id)){seen.add(id);queue.push(id)}
  assert.ok(seen.has(destination),'No supported road-graph connection to bridge approach')
})
