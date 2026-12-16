import {carSegments,carCanDrive,CAR_CONFIG} from './carRoad'
import {blocked,moveWithCollisions,type Collider,type ColliderSource} from '../graphics-lab/physics'
import type {Bounds,Point} from '../graphics-lab/geography'
import type {RoadSegment} from './roadSurfaces'
import survey from './survey.json'

export const TRAFFIC_RADIUS=CAR_CONFIG.radius
export type TrafficSupport={bounds:Bounds;ground:(x:number,z:number)=>number;collisions:Exclude<ColliderSource,Collider[]>}
export type TrafficRoute={id:string;roadId:string;points:Point[];length:number;distances:number[]}
export type TrafficAgent={id:string;route:TrafficRoute;along:number;x:number;z:number;y:number;heading:number;speed:number;distance:number;wheelAngle:number;waiting:boolean}
export type TrafficObstacle=Point&{radius:number;id:string}
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
const point=(p:number[]):Point=>({x:p[0],z:p[1]})
const interpolate=(a:Point,b:Point,t:number)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t})
export function makeTrafficRoute(id:string,roadId:string,points:Point[]):TrafficRoute{
  const distances=[0]
  for(let i=1;i<points.length;i++)distances.push(distances[i-1]+distance(points[i-1],points[i]))
  return {id,roadId,points,length:distances[distances.length-1],distances}
}
export function routePosition(route:TrafficRoute,along:number){
  const d=Math.max(0,Math.min(route.length,along))
  let i=1
  while(i<route.points.length-1&&route.distances[i]<d)i++
  const a=route.points[i-1],b=route.points[i],length=route.distances[i]-route.distances[i-1]
  return {...interpolate(a,b,length>0?(d-route.distances[i-1])/length:0),heading:Math.atan2(b.x-a.x,a.z-b.z)}
}
const box=(p:Point,r:number)=>({minX:p.x-r,maxX:p.x+r,minZ:p.z-r,maxZ:p.z+r})
function free(p:Point,s:TrafficSupport,allowed:(p:Point)=>boolean){
  const r=TRAFFIC_RADIUS,b=s.bounds,q=box(p,r)
  return q.minX>=b.minX&&q.maxX<=b.maxX&&q.minZ>=b.minZ&&q.maxZ<=b.maxZ&&allowed(p)&&Number.isFinite(s.ground(p.x,p.z))&&!s.collisions.query(q).some(c=>blocked(p,c,r))
}
// Preserve the surveyed polyline order. No inferred links across gaps,
// no claimed lane geometry. Split at obstructions and sharp corners.
export function buildTrafficRoutes(s:TrafficSupport,segments:RoadSegment[]=carSegments,allowed=carCanDrive):TrafficRoute[]{
  const routes:TrafficRoute[]=[]
  let run:Point[]=[],roadId=''
  function flush(){
    if(run.length>1){
      let points=run
      const tags=survey.records.find(r=>r.id===roadId)?.tags as Record<string,string|undefined>|undefined
      if(tags?.oneway==='-1')points=run.slice().reverse()
      const route=makeTrafficRoute('traffic-route/'+routes.length,roadId,points)
      if(route.length>=12)routes.push(route)
    }
    run=[]
  }
  for(const segment of segments){
    const a=point(segment.a),b=point(segment.b),length=distance(a,b)
    if(length<.01)continue
    const end=run[run.length-1],previous=run[run.length-2]
    const sharp=end&&previous&&(end.x-previous.x)*(b.x-a.x)+(end.z-previous.z)*(b.z-a.z)<Math.cos(Math.PI/4)*distance(end,previous)*length
    if(segment.id!==roadId||!end||distance(end,a)>.001||sharp)flush()
    roadId=segment.id
    const count=Math.ceil(length/.5)
    for(let i=0;i<=count;i++){
      const p=interpolate(a,b,i/count),last=run[run.length-1]
      if(!free(p,s,allowed)){flush();continue}
      if(last&&distance(last,p)<.00001)continue
      if(last&&(distance(last,p)>.51||Math.abs(s.ground(last.x,last.z)-s.ground(p.x,p.z))>.12||distance(moveWithCollisions(last,p.x-last.x,p.z-last.z,s.collisions,s.bounds,TRAFFIC_RADIUS).point,p)>.001))flush()
      run.push(p)
    }
  }
  flush()
  return routes.sort((a,b)=>b.length-a.length)
}
export function createTrafficAgent(id:string,route:TrafficRoute,along:number,s:TrafficSupport):TrafficAgent{
  const p=routePosition(route,along)
  return {id,route,along,...p,y:s.ground(p.x,p.z)+.03,speed:0,distance:0,wheelAngle:0,waiting:false}
}
const obstacleCollider=(p:TrafficObstacle):Collider=>({id:p.id,type:'circle',center:p,radius:p.radius})
export function trafficColliders(agents:TrafficAgent[]):Collider[]{return agents.map(a=>obstacleCollider({...a,radius:TRAFFIC_RADIUS}))}
export function stepTraffic(agents:TrafficAgent[],s:TrafficSupport,obstacles:TrafficObstacle[],dt:number,signalClearance:(agent:TrafficAgent)=>number=()=>Infinity){
  if(!Number.isFinite(dt)||dt<=0)return
  const delta=Math.min(dt,.2)
  // Sequential deterministic update; no two vehicles reserve the same space.
  for(const a of agents){
    const remaining=a.route.length-a.along
    const look=Math.min(remaining,Math.max(3,a.speed*a.speed/8+2))
    const others=[...obstacles,...agents.filter(b=>b!==a).map(b=>({...b,radius:TRAFFIC_RADIUS}))]
    const colliders=others.map(obstacleCollider)
    let clear=Math.min(remaining,signalClearance(a))
    for(let d=.25;d<=look+.25;d+=.25){
      const p=routePosition(a.route,a.along+Math.min(d,look))
      if(colliders.some(c=>blocked(p,c,TRAFFIC_RADIUS+.65))){clear=Math.min(clear,Math.max(0,d-.25));break}
    }
    const target=Math.min(6,Math.sqrt(2*4*Math.max(0,clear-.15)))
    a.speed=target>a.speed?Math.min(target,a.speed+1.8*delta):Math.max(target,a.speed-4*delta)
    const advance=Math.min(remaining,clear,a.speed*delta)
    const next=routePosition(a.route,a.along+advance)
    const sweep=moveWithCollisions(a,next.x-a.x,next.z-a.z,[...s.collisions.query({minX:Math.min(a.x,next.x)-TRAFFIC_RADIUS,maxX:Math.max(a.x,next.x)+TRAFFIC_RADIUS,minZ:Math.min(a.z,next.z)-TRAFFIC_RADIUS,maxZ:Math.max(a.z,next.z)+TRAFFIC_RADIUS}),...colliders],s.bounds,TRAFFIC_RADIUS)
    const safe=advance>0&&distance(sweep.point,next)<.0002&&!sweep.collision&&!sweep.boundary&&!colliders.some(c=>blocked(next,c,TRAFFIC_RADIUS))
    if(safe){
      a.along+=advance;a.distance+=advance;a.wheelAngle+=advance/CAR_CONFIG.wheelRadius
      Object.assign(a,next,{y:s.ground(next.x,next.z)+.03})
    }else a.speed=0
    if(remaining<.03||clear<.03)a.speed=0
    a.waiting=a.speed<.05
  }
}
