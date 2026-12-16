import {createBridgePassage} from './bridgePassage'
import {createMobility,toggleTransport,updateMobility,pauseMobility,type MobilityState,type MobilityProfile} from '../graphics-lab/mobility'
import {BICYCLE_CONFIG,type MobilityWorld} from '../graphics-lab/bicycle'
import type {PlayerInput,PlayerState} from '../graphics-lab/player'
import {blocked,type Collider} from '../graphics-lab/physics'
import {localPoints,type LabData,type Point,type Bounds} from '../graphics-lab/geography'
import {roadWidth} from '../graphics-lab/world'
import {CAR_CONFIG} from '../praca-v2/carRoad'
import {updateCar,wheelContacts,type CarSurface} from '../praca-v2/carPhysics'

type Segment={a:Point;b:Point;width:number;motor:boolean}
const motorClasses=new Set(['primary','secondary','tertiary','residential','unclassified','living_street','service'])
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
const nearBox=(p:Point,r:number)=>({minX:p.x-r,maxX:p.x+r,minZ:p.z-r,maxZ:p.z+r})
export function cityRoads(data:LabData){
  const segments:Segment[]=[],cells=new Map<string,Segment[]>(),size=24
  for(const f of data.geography.features){
    if(f.geometry.type!=='LineString'||!f.tags.highway||f.tags.indoor==='yes')continue
    const motor=motorClasses.has(f.tags.highway)&&!['no','private'].includes(f.tags.access)&&!['no','private'].includes(f.tags.motor_vehicle)&&!['no','private'].includes(f.tags.vehicle)
    if(!motor&&!['pedestrian','footway','path','cycleway'].includes(f.tags.highway))continue
    const points=localPoints(data,f.geometry.coordinates),width=roadWidth(f)
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i]
      if(distance(a,b)<.01)continue
      const segment={a,b,width,motor};segments.push(segment)
      const margin=width/2+1.5
      for(let x=Math.floor((Math.min(a.x,b.x)-margin)/size);x<=Math.floor((Math.max(a.x,b.x)+margin)/size);x++)
        for(let z=Math.floor((Math.min(a.z,b.z)-margin)/size);z<=Math.floor((Math.max(a.z,b.z)+margin)/size);z++){
          const key=x+':'+z,list=cells.get(key)??[];list.push(segment);cells.set(key,list)
        }
    }
  }
  function classify(p:Point):CarSurface{
    let result:CarSurface='offroad'
    for(const s of cells.get(Math.floor(p.x/size)+':'+Math.floor(p.z/size))??[]){
      const dx=s.b.x-s.a.x,dz=s.b.z-s.a.z,t=Math.max(0,Math.min(1,((p.x-s.a.x)*dx+(p.z-s.a.z)*dz)/(dx*dx+dz*dz)))
      const d=Math.hypot(p.x-s.a.x-t*dx,p.z-s.a.z-t*dz)
      if(s.motor&&d<=s.width/2)return 'road'
      if(d<=s.width/2+(s.motor?1.5:0))result='pavement'
    }
    return result
  }
  return {segments,classify}
}
export function findCityCarSpawn(roads:ReturnType<typeof cityRoads>,player:Point,bike:Point,world:MobilityWorld){
  const r=CAR_CONFIG.radius,candidates=roads.segments.filter(s=>s.motor&&s.width>=r*2).flatMap(s=>{
    const n=Math.max(1,Math.ceil(distance(s.a,s.b)/2)),heading=Math.atan2(s.b.x-s.a.x,s.a.z-s.b.z)
    return Array.from({length:n+1},(_,i)=>({x:s.a.x+(s.b.x-s.a.x)*i/n,z:s.a.z+(s.b.z-s.a.z)*i/n,heading}))
  }).filter(p=>distance(p,player)>5&&distance(p,player)<100&&distance(p,bike)>r+BICYCLE_CONFIG.radius+.5).sort((a,b)=>distance(a,player)-distance(b,player))
  return candidates.find(p=>{
    const box=nearBox(p,r),b=world.playable,h=world.surface(p.x,p.z),wheels=wheelContacts(p,p.heading,world.surface)
    return box.minX>=b.minX&&box.maxX<=b.maxX&&box.minZ>=b.minZ&&box.maxZ<=b.maxZ&&Number.isFinite(h)&&wheels.every(v=>Number.isFinite(v)&&Math.abs(v-h)<.22)&&!world.collisionSource.query(box).some(c=>blocked(p,c,r))
  })
}
export function createCityFleet(bicycle:MobilityState,player:PlayerState,world:MobilityWorld,getData:()=>LabData,bridgeReady?:(x:number,z:number)=>boolean){
  const passage=bridgeReady?createBridgePassage(world,bridgeReady):undefined
  let data=getData(),roads=cityRoads(data)
  const parking=findCityCarSpawn(roads,player,bicycle.bicycle,world)
  const car=parking?createMobility(parking,world.surface):undefined
  if(car&&parking)car.bicycle.heading=parking.heading
  let selected:'bicycle'|'car'='bicycle'
  const profiles:Record<'bicycle'|'car',MobilityProfile>={
    bicycle:{config:BICYCLE_CONFIG,label:'Bicicleta',id:'mobility/bicycle'},
    car:{config:CAR_CONFIG,label:'Carro',id:'mobility/car',mountRange:3.1,exitDistance:2.6,canDismount:p=>!passage?.onDeck(p),updateVehicle:(b,input,dt,w,c)=>updateCar(b,input,dt,passage?.worldFor(b,w)??w,c,passage?p=>passage.canDrive(b,p):undefined,p=>passage?.onDeck(p)?'road':roads.classify(p))}
  }
  const active=()=>selected==='car'&&car?car:bicycle
  const mode=():'foot'|'bicycle'|'car'=>'foot'===active().mode?'foot':selected
  function support():MobilityWorld{
    const other=selected==='car'?bicycle:car
    const radius=selected==='car'?BICYCLE_CONFIG.radius:CAR_CONFIG.radius
    const parked:Collider|undefined=other&&Number.isFinite(world.surface(other.bicycle.x,other.bicycle.z))?{id:selected==='car'?'mobility/bicycle':'mobility/car',type:'circle',center:other.bicycle,radius}:undefined
    const query=(box:Bounds,vehicle:boolean)=>{
      const source=vehicle?(world.bicycleCollisionSource??world.collisionSource):world.collisionSource
      // Only the drivable car ignores modal access rules in the arcade city.
      // Water, unavailable regions and physical footprints remain collidable.
      const result=vehicle&&selected==='car'?world.collisionSource.query(box).filter(c=>!c.id.startsWith('access/')):source.query(box)
      return parked?[...result,parked]:result
    }
    return {...world,collisionSource:{query:box=>query(box,false)},bicycleCollisionSource:{query:box=>query(box,true)}}
  }
  return {
    car,mode,
    carSurface:(x:number,z:number)=>car&&passage?passage.surfaceFor(car.bicycle,x,z):world.surface(x,z),
    startInCar(){
      if(!car||mode()!=='foot'||!car.bicycle.grounded)return false
      selected='car';car.mode='bicycle';car.message='Carro inicial · E para sair.'
      const b=car.bicycle
      Object.assign(player,{x:b.x,y:b.y,z:b.z,heading:b.heading,grounded:true,speed:0,velocityX:0,velocityY:0,velocityZ:0})
      return true
    },
    interact(kind?:'bicycle'|'car'){
      if(mode()==='foot'){
        if(kind==='car'&&!car)return false
        selected=kind??(car&&distance(player,car.bicycle)<distance(player,bicycle.bicycle)?'car':'bicycle')
      }
      if(kind&&mode()!=='foot'&&kind!==selected)return false
      if(mode()==='car'&&car&&passage?.onDeck(car.bicycle)){car.message='Desembarque disponível após a ponte.';return false}
      return toggleTransport(active(),player,support(),profiles[selected])
    },
    pause(){pauseMobility(active(),player)},
    update(input:PlayerInput,yaw:number,dt:number){
      const current=getData()
      if(current!==data){data=current;roads=cityRoads(data)}
      for(const m of [bicycle,car]){
        if(!m||m===active())continue
        const h=world.surface(m.bicycle.x,m.bicycle.z)
        m.bicycle.grounded=Number.isFinite(h)
        if(m.bicycle.grounded)m.bicycle.y=h+.03
      }
      if(mode()==='car'&&car?.dismountRequested&&passage?.onDeck(car.bicycle))car.dismountRequested=false
      updateMobility(active(),player,input,yaw,Math.min(.2,dt),support(),profiles[selected])
    },
    snapshot(){return {mode:mode(),near:distance(player,active().bicycle)<=(selected==='car'?3.1:2.4),message:active().message,parked:{x:bicycle.bicycle.x,z:bicycle.bicycle.z},phase:bicycle.bicycle.pedalPhase,steering:bicycle.bicycle.steer,car:car?{x:car.bicycle.x,z:car.bicycle.z,resident:car.bicycle.grounded,distance:distance(player,car.bicycle)}:undefined}}
  }
}
