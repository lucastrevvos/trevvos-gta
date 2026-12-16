import {expect,test} from 'vitest'
import {bridgeAt,bridgeLength,bridgeProjection} from './bridgeModel'
import {connectedDeckHeight,createBridgePassage} from './bridgePassage'
import {createBicycle} from '../graphics-lab/bicycle'
import type {MobilityWorld} from '../graphics-lab/bicycle'
import {updateCar} from '../praca-v2/carPhysics'
import {CAR_CONFIG} from '../praca-v2/carRoad'
import type {Point} from '../graphics-lab/geography'
import type {Collider} from '../graphics-lab/physics'

function extended(s:number){
  const p=bridgeAt(s),extra=s<0?s:s>bridgeLength?s-bridgeLength:0
  return {...p,x:p.x+Math.sin(p.heading)*extra,z:p.z-Math.cos(p.heading)*extra}
}
const start=bridgeAt(0),end=bridgeAt(bridgeLength)
const near=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)<25
const base:MobilityWorld={
  playable:{minX:-2500,maxX:250,minZ:-1500,maxZ:500},
  surface:(x,z)=>near({x,z},start)?connectedDeckHeight(0):near({x,z},end)?connectedDeckHeight(bridgeLength):NaN,
  slope:()=>({x:0,z:0}),collisionSource:{query:()=>[]}
}
function drive(car:ReturnType<typeof createBicycle>,passage:ReturnType<typeof createBridgePassage>,world:MobilityWorld,direction:1|-1){
  const s=bridgeProjection(car).along,target=extended(s+direction*10)
  const heading=Math.atan2(target.x-car.x,car.z-target.z)
  const error=Math.atan2(Math.sin(heading-car.heading),Math.cos(heading-car.heading))
  updateCar(car,{forward:1,right:Math.max(-1,Math.min(1,error*3)),run:false},.05,
    passage.worldFor(car,world),{...CAR_CONFIG,maxSpeed:10},p=>passage.canDrive(car,p),()=> 'road')
}
test('continuous support permits entry and exit on both ends with no reset or teleport',()=>{
  const passage=createBridgePassage(base,()=>true)
  for(const direction of [1,-1] as const){
    const initial=extended(direction===1?-4:bridgeLength+4)
    const car=createBicycle(initial,base.surface);car.heading=initial.heading+(direction===-1?Math.PI:0)
    let crossed=false
    for(let i=0;i<5000;i++){
      const previous={x:car.x,z:car.z}
      drive(car,passage,base,direction)
      expect(Math.hypot(car.x-previous.x,car.z-previous.z)).toBeLessThanOrEqual(.51)
      expect(Number.isFinite(car.y)).toBe(true)
      const q=bridgeProjection(car)
      if(!q.interior&&car.distance>bridgeLength){crossed=true;break}
    }
    expect(crossed,'must reach the opposite land approach').toBe(true)
    expect(passage.onDeck(car)).toBe(false)
    expect(Number.isFinite(base.surface(car.x,car.z))).toBe(true)
  }
})
test('vehicle cannot enter laterally or exit sideways into land or water',()=>{
  const mid=bridgeAt(bridgeLength/2)
  const beside={x:mid.x+Math.cos(mid.heading)*5,z:mid.z+Math.sin(mid.heading)*5}
  const passage=createBridgePassage({...base,surface:()=>0},()=>true)
  expect(passage.canDrive(mid,beside)).toBe(false)
  expect(passage.canDrive(beside,mid)).toBe(false)
  const car=createBicycle(mid,(x,z)=>passage.surfaceFor(mid,x,z))
  car.heading=mid.heading+Math.PI/2
  for(let i=0;i<40;i++)updateCar(car,{forward:1,right:0,run:false},.1,passage.worldFor(car,base),CAR_CONFIG,p=>passage.canDrive(car,p),()=> 'road')
  expect(passage.onDeck(car)).toBe(true)
})
test('deck support and coastal override fail closed on unready cells and preserve physical guards',()=>{
  const mid=bridgeAt(bridgeLength/2),colliders:Collider[]=[
    {id:'coast/blocked/0',type:'circle',center:mid,radius:100},
    {id:'stream/-6:-2',type:'circle',center:mid,radius:20},
    {id:'building/test',type:'circle',center:mid,radius:2}]
  const world={...base,collisionSource:{query:()=>colliders}}
  const blockedPassage=createBridgePassage(world,()=>false)
  expect(blockedPassage.surfaceFor(mid,mid.x,mid.z)).toBeNaN()
  const w=blockedPassage.worldFor(mid,world)
  expect(w.collisionSource.query(world.playable).map(c=>c.id)).toEqual(['stream/-6:-2','building/test'])
  expect(blockedPassage.worldFor(start,world).collisionSource.query(world.playable).map(c=>c.id)).toContain('stream/-6:-2')
  const outside={x:0,z:0}
  expect(blockedPassage.worldFor(outside,world).collisionSource.query(world.playable)).toEqual(colliders)
  expect(world.surface(mid.x,mid.z)).toBeNaN()
})
