import {updateCar,classifyCarSurface} from './carPhysics'
import {CAR_CONFIG,findCarParking} from './carRoad'
import { BICYCLE_CONFIG,type MobilityWorld } from '../graphics-lab/bicycle'
import { createMobility,toggleTransport,updateMobility,pauseMobility,type MobilityState,type MobilityProfile } from '../graphics-lab/mobility'
import { blocked,moveWithCollisions,type Collider } from '../graphics-lab/physics'
import type { PlayerInput,PlayerState } from '../graphics-lab/player'
import type { Point } from '../graphics-lab/geography'

export const SCOOTER_CONFIG={...BICYCLE_CONFIG,maxSpeed:5.5,acceleration:2.4,braking:5,coasting:.85,radius:.75,wheelRadius:.125,wheelbase:.83,maxStepHeight:.075,maxSlopeDegrees:20,groundSnap:.12}
export type VehicleKind='bicycle'|'scooter'|'car'
const profiles:Record<VehicleKind,MobilityProfile>={
  bicycle:{config:BICYCLE_CONFIG,label:'Bicicleta',id:'mobility/bicycle'},
  scooter:{config:SCOOTER_CONFIG,label:'Patinete',id:'mobility/scooter'},
  car:{config:CAR_CONFIG,label:'Carro',id:'mobility/car',mountRange:3.1,exitDistance:2.6,updateVehicle:updateCar}
}
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
export function createTransportFleet(bicycle:MobilityState,player:PlayerState,world:MobilityWorld){
  const bike=bicycle.bicycle,c=SCOOTER_CONFIG
  // Experimental parking positions only. Keep the original walking approach clear.
  const candidates=[2.1,2.25,2.35].flatMap(d=>[Math.PI,0,Math.PI*.75,Math.PI*.25].map(a=>({x:player.x+d*Math.cos(a),z:player.z+d*Math.sin(a)})))
  const p=candidates.find(q=>{
    if(distance(q,bike)<c.radius+BICYCLE_CONFIG.radius+.4||!Number.isFinite(world.surface(q.x,q.z)))return false
    const b=world.playable,box={minX:q.x-c.radius,maxX:q.x+c.radius,minZ:q.z-c.radius,maxZ:q.z+c.radius}
    if(box.minX<b.minX||box.maxX>b.maxX||box.minZ<b.minZ||box.maxZ>b.maxZ||world.collisionSource.query(box).some(v=>blocked(q,v,c.radius)))return false
    if(Math.abs(world.surface(q.x,q.z)-world.surface(player.x,player.z))>.15||Math.hypot(...Object.values(world.slope(q.x,q.z)))>Math.tan(Math.PI/9))return false
    const route=moveWithCollisions(player,q.x-player.x,q.z-player.z,world.collisionSource,b)
    return distance(route.point,q)<.01&&[0,.25,.5,.75,1].every(t=>Math.abs(world.surface(player.x+(q.x-player.x)*t,player.z+(q.z-player.z)*t)-world.surface(player.x,player.z))<=.2)
  })
  if(!p)throw Error('No supported V2 scooter parking position')
  const parking=findCarParking(player,world,[bike,p])
  const car=parking?createMobility(parking,world.surface):undefined
  if(car&&parking)car.bicycle.heading=parking.heading
  const vehicles={bicycle,scooter:createMobility(p,world.surface),car}
  let selected:VehicleKind='bicycle'
  const keys:VehicleKind[]=car?['bicycle','scooter','car']:['bicycle','scooter']
  function withOther(k:VehicleKind):MobilityWorld{
    const parked:Collider[]=keys.filter(key=>key!==k).map(key=>({id:profiles[key].id,type:'circle',center:vehicles[key]!.bicycle,radius:profiles[key].config.radius}))
    const source={query:(box:Parameters<MobilityWorld['collisionSource']['query']>[0])=>[...world.collisionSource.query(box),...parked.filter(c=>c.type==='circle'&&box.minX<=c.center.x+c.radius&&box.maxX>=c.center.x-c.radius&&box.minZ<=c.center.z+c.radius&&box.maxZ>=c.center.z-c.radius)]}
    return {...world,collisionSource:source,bicycleCollisionSource:source}
  }
  const mode=():'foot'|VehicleKind=>vehicles[selected]!.mode==='foot'?'foot':selected
  return {
    vehicles,mode,
    interact(kind?:VehicleKind){
      if(mode()==='foot'){
        if(kind&&!vehicles[kind])return false
        selected=kind??keys.reduce((a,b)=>distance(player,vehicles[a]!.bicycle)<=distance(player,vehicles[b]!.bicycle)?a:b)
      }
      return toggleTransport(vehicles[selected]!,player,withOther(selected),profiles[selected])
    },
    update(input:PlayerInput,yaw:number,dt:number){
      updateMobility(vehicles[selected]!,player,input,yaw,dt,withOther(selected),profiles[selected])
    },
    pause(){pauseMobility(vehicles[selected]!,player)},
    snapshot(){
      return {mode:mode(),near:distance(player,vehicles.bicycle.bicycle)<=2.4,nearScooter:distance(player,vehicles.scooter.bicycle)<=2.4,carSurface:mode()==='car'&&car?classifyCarSurface(car.bicycle):undefined,nearCar:!!car&&distance(player,car.bicycle)<=3.1,car:car?{x:car.bicycle.x,z:car.bicycle.z}:undefined,message:vehicles[selected]!.message,parked:{x:vehicles.bicycle.bicycle.x,z:vehicles.bicycle.bicycle.z},scooter:{x:vehicles.scooter.bicycle.x,z:vehicles.scooter.bicycle.z}}
    }
  }
}
