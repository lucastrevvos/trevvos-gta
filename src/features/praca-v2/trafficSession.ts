import {Frustum,Group,Matrix4,Sphere,Vector3,type PerspectiveCamera} from 'three'
import {createSignalController} from './trafficSignals'
import {createBicycle} from '../graphics-lab/bicycle'
import {createCarVisual} from './carVisual'
import {disposeCharacter} from '../../shared/avatarAsset'
import {buildTrafficRoutes,createTrafficAgent,routePosition,stepTraffic,trafficColliders,TRAFFIC_RADIUS,type TrafficAgent,type TrafficObstacle,type TrafficSupport} from './traffic'

export function createTrafficSession(support:TrafficSupport,enabled=true,profile:'low'|'balanced'='balanced'){
  const root=new Group();root.name='Tráfego experimental V2.20'
  const routes=enabled?buildTrafficRoutes(support):[]
  const signals=createSignalController();signals.bind(routes)
  let initialized=enabled,density=1,nextId=1,retiredDistance=0,disposed=false
  const agents:TrafficAgent[]=[],visuals=new Map<string,ReturnType<typeof createCarVisual>>()
  const frustum=new Frustum(),matrix=new Matrix4(),sphere=new Sphere(new Vector3(),2.5)
  let routeIndex=0,spawnClock=0
  function remove(a:TrafficAgent){
    const visual=visuals.get(a.id)
    if(visual)disposeCharacter(visual.model)
    visuals.delete(a.id);agents.splice(agents.indexOf(a),1);retiredDistance+=a.distance
  }
  function configure(value:boolean,d:number){
    enabled=value;density=Math.max(0,Math.min(1,Number.isFinite(d)?d:1))
    if(enabled&&!initialized){routes.push(...buildTrafficRoutes(support));signals.bind(routes);initialized=true}
    if(!enabled||density===0)while(agents.length)remove(agents[agents.length-1])
  }
  const target=()=>enabled?Math.round((profile==='low'?2:4)*density):0
  const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z)
  return {
    root,configure,signals:()=>signals.snapshot(),
    quality(value:'low'|'balanced'){profile=value},
    colliders:()=>trafficColliders(agents),
    obstacles:()=>agents.map(a=>({x:a.x,z:a.z,radius:TRAFFIC_RADIUS,id:a.id})),
    update(player:{x:number;z:number},obstacles:TrafficObstacle[],camera:PerspectiveCamera,delta:number){
      if(disposed)return
      const dt=Math.max(0,Math.min(.2,delta))
      signals.tick(dt)
      if(!enabled)return
      camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      const visible=(p:{x:number;z:number})=>{
        sphere.center.set(p.x,support.ground(p.x,p.z)+.7,p.z)
        return frustum.intersectsSphere(sphere)
      }
      // Never recycle a car that is near the player or in the camera frustum.
      for(const a of [...agents])if((a.along>=a.route.length-.20||agents.length>target())&&dist(a,player)>25&&!visible(a))remove(a)
      spawnClock-=dt
      if(agents.length<target()&&routes.length&&spawnClock<=0){
        spawnClock=.7
        for(let i=0;i<routes.length;i++){
          const route=routes[routeIndex++%routes.length]
          const along=Math.min(2,route.length*.15),p=routePosition(route,along)
          if(dist(p,player)<12||(visible(p)&&nextId>1)||obstacles.some(o=>dist(p,o)<TRAFFIC_RADIUS+o.radius+1)||agents.some(a=>dist(a,p)<2*TRAFFIC_RADIUS+5))continue
          const agent=createTrafficAgent('traffic/'+nextId++,route,along,support)
          const visual=createCarVisual(['#96634d','#747d84','#d0c8b6','#426c58'][agents.length%4])
          agents.push(agent);visuals.set(agent.id,visual);root.add(visual.model)
          break
        }
      }
      stepTraffic(agents,support,obstacles,dt,signals.clearance)
      for(const a of agents){
        const state={...createBicycle(a,support.ground),...a,driveSpeed:a.speed}
        visuals.get(a.id)?.update(state,support.ground)
      }
    },
    snapshot(){return {enabled,density,target:target(),active:agents.length,moving:agents.filter(a=>a.speed>.05).length,routes:routes.length,distance:retiredDistance+agents.reduce((sum,a)=>sum+a.distance,0),vehicles:agents.map(a=>({id:a.id,x:a.x,z:a.z,heading:a.heading}))}},
    dispose(){if(disposed)return;disposed=true;while(agents.length)remove(agents[agents.length-1]);root.removeFromParent()}
  }
}
