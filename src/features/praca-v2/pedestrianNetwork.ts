import {pedestrianClear,type PedestrianGraph,type PedestrianNode,type PedestrianSupport} from '../graphics-lab/pedestrianGraph'
import type {Point} from '../graphics-lab/geography'
import {mappedRoadSegments} from './roadSurfaces'
import {sidewalkRise,CURB_HEIGHT,SIDEWALK_WIDTH} from './sidewalks'
import {clipSegment} from './terrainModel'
import survey from './survey.json'

const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
const sidewalks=(p:Point)=>sidewalkRise(p.x,p.z)===CURB_HEIGHT
const pedRoads=new Set(survey.records.filter(r=>r.tags.highway==='pedestrian').map(r=>r.id))
export function buildV2PedestrianGraph(support:PedestrianSupport):PedestrianGraph{
  const graph:PedestrianGraph={nodes:[],byId:new Map(),estimatedJoins:0,destinations:[]}
  function add(p:Point,source:string,label:string,estimated:boolean,deviation:number){
    if(!pedestrianClear(p,p,support))return
    const id=source+'@'+Math.round(p.x*20)+':'+Math.round(p.z*20)
    const existing=graph.byId.get(id)
    if(existing)return existing
    const n:PedestrianNode={...p,id,source,label,estimated,deviation,links:[]}
    graph.nodes.push(n);graph.byId.set(id,n);return n
  }
  function link(a:PedestrianNode|undefined,b:PedestrianNode|undefined,estimated=false){
    if(!a||!b||a===b||a.links.includes(b.id)||!pedestrianClear(a,b,support))return
    if(estimated){
      const count=Math.max(1,Math.ceil(distance(a,b)/.15))
      for(let i=0;i<=count;i++){
        const p={x:a.x+(b.x-a.x)*i/count,z:a.z+(b.z-a.z)*i/count}
        if(!sidewalks(p))return
      }
    }
    a.links.push(b.id);b.links.push(a.id)
  }
  function line(a:number[],b:number[],source:string,label:string,estimated:boolean,deviation:number){
    const clipped=clipSegment(a,b)
    if(!clipped)return
    const [A,B]=clipped,len=Math.hypot(B[0]-A[0],B[1]-A[1])
    if(len<.01)return
    const count=Math.max(1,Math.ceil(len/(estimated?2:4)))
    let last:PedestrianNode|undefined
    for(let i=0;i<=count;i++){
      const p={x:A[0]+(B[0]-A[0])*i/count,z:A[1]+(B[1]-A[1])*i/count}
      const next=(!estimated||sidewalks(p))?add(p,source,label,estimated,deviation):undefined
      link(last,next,estimated);last=next
    }
  }
  for(const r of survey.records){
    if(r.type!=='LineString'||!['footway','pedestrian','path'].includes(r.tags.highway??'')||['private','no'].includes((r.tags as Record<string,string|undefined>).access??'')||['private','no'].includes((r.tags as Record<string,string|undefined>).foot??''))continue
    const width=Number(r.tags.width)
    if(Number.isFinite(width)&&width<.75)continue
    const deviation=Math.max(.05,Math.min(.65,(Number.isFinite(width)?width:2)/2-.34))
    for(const path of r.paths)for(let i=1;i<path.length;i++)line(path[i-1],path[i],r.id,r.tags.name??'Caminho público OSM',false,deviation)
  }
  for(const s of mappedRoadSegments()){
    if(pedRoads.has(s.id))continue
    const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],len=Math.hypot(dx,dz)
    if(len<.01)continue
    for(const side of [-1,1]){
      const d=side*(s.width/2+SIDEWALK_WIDTH/2),x=-dz/len*d,z=dx/len*d
      line([s.a[0]+x,s.a[1]+z],[s.b[0]+x,s.b[1]+z],s.id+'/side/'+side,'Calçada estimada · '+s.name,true,.25)
    }
  }
  // Join near-coincident mapped path endpoints, or sidewalk-to-sidewalk
  // links that stay entirely on the sidewalk mask. Never infer road crossings.
  const cells=new Map<string,PedestrianNode[]>()
  for(const n of graph.nodes){
    const x=Math.floor(n.x),z=Math.floor(n.z)
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const m of cells.get((x+dx)+':'+(z+dz))??[]){
      const d=distance(n,m)
      if(n.links.includes(m.id)||d>((n.estimated||m.estimated)? .8:.12))continue
      const before=n.links.length
      link(n,m,n.estimated||m.estimated)
      if(n.links.length>before)graph.estimatedJoins++
    }
    const key=x+':'+z,cell=cells.get(key)??[];cell.push(n);cells.set(key,cell)
  }
  // Named destinations are nearby public route nodes, not interiors.
  for(const [id,label] of [['node/5711754286','Observar a Figueira'],['way/131337293','Passear perto da Catedral'],['way/150819853','Passear perto do Palácio']]){
    const r=survey.records.find(r=>r.id===id)
    if(!r)continue
    const anchor={x:r.anchor[0],z:r.anchor[1]}
    const nodes=graph.nodes.filter(n=>n.links.length&&distance(n,anchor)<35).sort((a,b)=>distance(a,anchor)-distance(b,anchor)).slice(0,12)
    if(nodes.length)graph.destinations!.push({id,label,nodes:nodes.map(n=>n.id)})
  }
  const routes=new Map<string,PedestrianNode[]>()
  for(const n of graph.nodes)if(n.links.length){const list=routes.get(n.source)??[];list.push(n);routes.set(n.source,list)}
  for(const [id,nodes] of routes)if(nodes.length>2)graph.destinations!.push({id,label:'Percorrer '+nodes[0].label,nodes:nodes.map(n=>n.id)})
  return graph
}
