import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry } from 'three'
import type {SignalState} from './trafficSignals'
import { dem } from './terrainModel'
import { mappedRoadSegments } from './roadSurfaces'
import { sidewalkRise, urbanWalkAltitude, CURB_HEIGHT } from './sidewalks'
import survey from './survey.json'

export const SIGNAL_RADIUS=.15
const [minX,minZ,maxX,maxZ]=dem.bounds
const records=survey.records.filter(r=>r.type==='Point'&&r.tags.highway==='traffic_signals')
const roads=mappedRoadSegments().filter(s=>survey.records.find(r=>r.id===s.id)?.tags.highway!=='pedestrian')
const obstacles=survey.records.filter(r=>r.type==='Polygon'&&['building','equipment','monument','garden','plaza'].includes(r.category))
const points=survey.records.filter(r=>r.type==='Point'&&['tree','monument'].includes(r.category))
function distance(x:number,z:number,a:number[],b:number[]){
  const dx=b[0]-a[0],dz=b[1]-a[1]
  const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)))
  return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)
}
function inside(x:number,z:number,ring:number[][]){
  let hit=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j]
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit
  }
  return hit
}
function clear(x:number,z:number){
  if(x<minX+1.5||x>maxX-1.5||z<minZ+1.5||z>maxZ-1.5)return false
  if([[0,0],[.2,0],[-.2,0],[0,.2],[0,-.2]].some(([dx,dz])=>sidewalkRise(x+dx,z+dz)!==CURB_HEIGHT))return false
  for(const r of obstacles){
    const ring=r.paths[0]
    if(inside(x,z,ring)||ring.slice(1).some((b,i)=>distance(x,z,ring[i],b)<.45))return false
  }
  return points.every(r=>Math.hypot(x-r.anchor[0],z-r.anchor[1])>(r.id==='node/5711754286'?5.3:r.category==='tree'?.8:1.5))
}
export type SignalPlacement={id:string;anchor:number[];x:number;z:number;yaw:number;roadId:string;offset:number}
export function mappedSignalAnchors(){return records.map(r=>({id:r.id,anchor:r.anchor}))}
let cached:SignalPlacement[]|undefined
export function signalPlacements():SignalPlacement[]{
  if(cached)return cached
  const result:SignalPlacement[]=[]
  for(const r of records){
    const [x,z]=r.anchor
    const nearby=roads.filter(s=>distance(x,z,s.a,s.b)<.6)
    const candidates:SignalPlacement[]=[]
    for(const s of nearby){
      const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],len=Math.hypot(dx,dz)
      if(len<.01)continue
      const ux=dx/len,uz=dz/len
      for(const sign of [-1,1])for(const lateral of [.45,.7,1,1.2])for(const along of [0,-.7,.7,-1.4,1.4,-2.1,2.1,-3,3,-4,4]){
        const px=x+ux*along-uz*sign*(s.width/2+lateral),pz=z+uz*along+ux*sign*(s.width/2+lateral)
        if(!clear(px,pz)||result.some(p=>Math.hypot(p.x-px,p.z-pz)<1))continue
        candidates.push({id:r.id,anchor:r.anchor,x:px,z:pz,yaw:Math.atan2(x-px,z-pz),roadId:s.id,offset:Math.hypot(px-x,pz-z)})
      }
    }
    candidates.sort((a,b)=>a.offset-b.offset)
    if(candidates.length)result.push(candidates[0])
  }
  cached=result
  return cached
}
export function createStreetFurniture(){
  const group=new Group()
  group.name='V2.14 / semáforos cadastrados'
  const metal=new MeshStandardMaterial({color:'#656a68',roughness:.78})
  const casing=new MeshStandardMaterial({color:'#303535',roughness:.86})
  const lensColors=['#6c2525','#846a25','#285c42']
  const poleGeo=new CylinderGeometry(.065,.085,3.15,12)
  const baseGeo=new CylinderGeometry(SIGNAL_RADIUS,SIGNAL_RADIUS,.12,12)
  const headGeo=new BoxGeometry(.31,.86,.26),visorGeo=new BoxGeometry(.31,.07,.24)
  const lensGeo=new SphereGeometry(.095,12,8)
  for(const p of signalPlacements()){
    const root=new Group()
    root.name=p.id
    root.position.set(p.x,urbanWalkAltitude(p.x,p.z)!-dem.originAltitude,p.z)
    root.rotation.y=p.yaw
    root.userData={entityId:p.id,anchor:p.anchor,roadId:p.roadId,offset:p.offset,positionSource:'OSM signal node; physical pole placement estimated',state:'static; no active signal phase'}
    const add=(g:BoxGeometry|CylinderGeometry|SphereGeometry,m:MeshStandardMaterial,x:number,y:number,z:number)=>{
      const mesh=new Mesh(g,m);mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);return mesh
    }
    add(baseGeo,metal,0,.06,0)
    add(poleGeo,metal,0,1.575,0)
    add(headGeo,casing,0,2.82,0)
    for(let i=0;i<3;i++){
      const y=3.08-i*.26
      const lens=add(lensGeo,new MeshStandardMaterial({color:lensColors[i],roughness:.47}),0,y,.13);lens.name='signal-lens/'+i;lens.scale.z=.38
      add(visorGeo,casing,0,y+.11,.2)
    }
    group.add(root)
  }
  // Dispose unused shared assets when no safe supports can be placed.
  if(!group.children.length){for(const g of [poleGeo,baseGeo,headGeo,visorGeo,lensGeo])g.dispose();for(const m of [metal,casing])m.dispose()}
  return group
}

export function updateSignalVisual(group:Group,states:SignalState[]){
  const colors=['#ff3636','#ffc43c','#38f27e'],phases=['red','yellow','green']
  for(const state of states){
    const root=group.getObjectByName(state.id)
    if(!root||root.userData.state===state.phase)continue
    root.userData.state=state.phase
    for(let i=0;i<3;i++){
      const lens=root.getObjectByName('signal-lens/'+i)
      if(lens instanceof Mesh&&lens.material instanceof MeshStandardMaterial){
        const active=state.phase===phases[i]
        lens.material.emissive.set(active?colors[i]:'#000000')
        lens.material.emissiveIntensity=active?1.8:0
      }
    }
  }
}
