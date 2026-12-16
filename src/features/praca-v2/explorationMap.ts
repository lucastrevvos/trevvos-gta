import survey from './survey.json'
import { dem } from './terrainModel'
import { mappedBuildings } from './architecture'

export type MapPoint={x:number;z:number}
export const mapBounds={minX:dem.bounds[0],minZ:dem.bounds[1],maxX:dem.bounds[2],maxZ:dem.bounds[3]}
export const mapWidth=mapBounds.maxX-mapBounds.minX
export const mapHeight=mapBounds.maxZ-mapBounds.minZ
export function projectPoint(p:MapPoint){return {x:p.x-mapBounds.minX,y:p.z-mapBounds.minZ}}
export function headingDegrees(heading:number){return ((heading*180/Math.PI)%360+360)%360}
export function straightDistance(a:MapPoint,b:MapPoint){return Math.hypot(b.x-a.x,b.z-a.z)}
const ids=['node/5711754286','way/131337293','way/150819853','way/673893585','way/673893584','way/673893583','node/6310957845','node/6310957846','node/6310957847','node/6310957848','node/9113972634']
export const destinations=ids.map((id,i)=>{
  const r=survey.records.find(r=>r.id===id)
  if(!r)throw Error('Missing mapped destination '+id)
  return {id,number:i+1,name:id==='way/673893583'?'Memorial da Guerra do Paraguai':r.name,x:r.anchor[0],z:r.anchor[1]}
})
export function nearestDestination(p:MapPoint){
  let closest=destinations[0],distance=straightDistance(p,closest)
  for(const candidate of destinations.slice(1)){
    const d=straightDistance(p,candidate)
    if(d<distance){closest=candidate;distance=d}
  }
  return {destination:closest,distance}
}
const represented=new Set(mappedBuildings().map(r=>r.id))
export const mapFeatures=survey.records.filter(r=>r.type!=='Point'&&['plaza','path','garden','equipment','building','monument'].includes(r.category)).map(r=>({
  id:r.id,category:r.category,partial:r.category==='building'&&!represented.has(r.id),
  path:r.paths.map(ring=>ring.map(([x,z],i)=>{const p=projectPoint({x,z});return (i?'L':'M')+p.x.toFixed(3)+' '+p.y.toFixed(3)}).join(' ')+(r.type==='Polygon'?' Z':'')).join(' ')
}))
export function collisionLabel(id:string|null){
  if(!id)return null
  if(id==='road/restricted')return 'Limite de circulação do carro'
  if(id.startsWith('traffic/'))return 'Carro NPC'
  if(id==='mobility/car')return 'Carro estacionado'
  if(id==='stream/unsupported')return 'Terreno indisponível'
  const r=survey.records.find(r=>r.id===id)
  return r?r.name+(r.category==='building'&&!represented.has(id)?' · volume não renderizado':''):'Obstáculo cadastrado'
}
