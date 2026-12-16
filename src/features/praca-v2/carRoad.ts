import {mappedRoadSegments,roadCoverage} from './roadSurfaces'
import {dem} from './terrainModel'
import survey from './survey.json'
import {BICYCLE_CONFIG,type MobilityWorld} from '../graphics-lab/bicycle'
import {blocked} from '../graphics-lab/physics'
import type {Point} from '../graphics-lab/geography'

export const CAR_CONFIG={...BICYCLE_CONFIG,maxSpeed:8.33,reverseMaxSpeed:2,acceleration:2.2,braking:5.5,coasting:1.1,radius:2.05,wheelRadius:.31,wheelbase:2.42,maxStepHeight:.22,maxSlopeDegrees:28,groundSnap:.035}
const permitted=new Set(survey.records.filter(r=>{
  const t=r.tags as Record<string,string|undefined>
  return ['secondary','tertiary','residential','living_street','unclassified','primary','service'].includes(t.highway??'')&&!['no','private'].includes(t.access??'')&&!['no','private'].includes(t.motor_vehicle??'')&&!['no','private'].includes(t.vehicle??'')
}).map(r=>r.id))
export const carSegments=mappedRoadSegments().filter(r=>permitted.has(r.id))
let coverage:Uint8Array|undefined
const size=1024
const [minX,minZ,maxX,maxZ]=dem.bounds
export function onRoad(p:Point){
  if(p.x<minX||p.x>=maxX||p.z<minZ||p.z>=maxZ)return false
  coverage??=roadCoverage(size)
  const i=Math.floor((p.x-minX)/(maxX-minX)*size),j=Math.floor((p.z-minZ)/(maxZ-minZ)*size)
  if(!coverage[j*size+i])return false
  return carSegments.some(r=>{
    const dx=r.b[0]-r.a[0],dz=r.b[1]-r.a[1],t=Math.max(0,Math.min(1,((p.x-r.a[0])*dx+(p.z-r.a[1])*dz)/(dx*dx+dz*dz)))
    return Math.hypot(p.x-r.a[0]-t*dx,p.z-r.a[1]-t*dz)<=r.width/2
  })
}
// Conservative disk around compact car, sampled at centre and two radii.
// Approximate road envelope, not legal routing or precise lane geometry.
export function carCanDrive(p:Point){
  return onRoad(p)&&[CAR_CONFIG.radius*.5,CAR_CONFIG.radius].every(r=>Array.from({length:12},(_,i)=>i*Math.PI/6).every(a=>onRoad({x:p.x+r*Math.cos(a),z:p.z+r*Math.sin(a)})))
}
export function findCarParking(player:Point,w:MobilityWorld,occupied:Point[]){
  const r=CAR_CONFIG.radius
  const candidates=carSegments.flatMap(s=>{
    const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/2))
    return Array.from({length:n+1},(_,i)=>({x:s.a[0]+dx*i/n,z:s.a[1]+dz*i/n,heading:Math.atan2(dx,-dz)}))
  }).sort((a,b)=>Math.hypot(a.x-player.x,a.z-player.z)-Math.hypot(b.x-player.x,b.z-player.z))
  return candidates.find(p=>{
    const b=w.playable,box={minX:p.x-r,maxX:p.x+r,minZ:p.z-r,maxZ:p.z+r}
    return box.minX>=b.minX&&box.maxX<=b.maxX&&box.minZ>=b.minZ&&box.maxZ<=b.maxZ&&occupied.every(q=>Math.hypot(p.x-q.x,p.z-q.z)>r+1.2)&&Math.hypot(p.x-player.x,p.z-player.z)>r+2&&carCanDrive(p)&&Number.isFinite(w.surface(p.x,p.z))&&Math.hypot(...Object.values(w.slope(p.x,p.z)))<Math.tan(Math.PI/10)&&!w.collisionSource.query(box).some(c=>blocked(p,c,r))
  })
}
