import {expect,test} from 'vitest'
import {CAR_CONFIG,carCanDrive} from './carRoad'
import {createCarVisual} from './carVisual'
import {createBicycle,updateBicycle,type MobilityWorld} from '../graphics-lab/bicycle'
import {createMobility,toggleTransport,updateMobility} from '../graphics-lab/mobility'
import {createPlayer} from '../graphics-lab/player'
import {createTransportFleet} from './transportFleet'
import {createExplorationWorld,createV2Mobility} from '../../app/pracaV2Exploration'
import {Box3,Vector3} from 'three'
import {disposeCharacter} from '../../shared/avatarAsset'

test('compact car has a supported parking candidate outside the mapped plaza',()=>{
  const world=createExplorationWorld(),{mobility,mobilityWorld}=createV2Mobility(world)
  const fleet=createTransportFleet(mobility,world.player,mobilityWorld)
  expect(fleet.vehicles.car).toBeDefined()
  const car=fleet.vehicles.car!.bicycle
  expect(carCanDrive(car)).toBe(true)
  expect(carCanDrive({x:0,z:0})).toBe(false)
  expect(carCanDrive({x:1000,z:1000})).toBe(false)
  expect(fleet.snapshot().nearCar).toBe(false)
  expect(fleet.interact('car')).toBe(false)
})
const flat:MobilityWorld={playable:{minX:-100,maxX:100,minZ:-100,maxZ:100},surface:()=>0,slope:()=>({x:0,z:0}),collisionSource:{query:()=>[]}}
test('car kinematics accelerate, brake, reverse and reject departure from allowed surface',()=>{
  const car=createBicycle({x:0,z:0},flat.surface)
  const forward={forward:1,right:0,run:false}
  for(let i=0;i<30;i++)updateBicycle(car,forward,.1,flat,CAR_CONFIG,p=>p.z>=-2)
  expect(car.z).toBeGreaterThanOrEqual(-2)
  expect(car.z).toBeLessThan(-1)
  expect(car.collision).toBe('road/restricted')
  for(let i=0;i<10;i++)updateBicycle(car,{forward:-1,right:0,run:true},.1,flat,CAR_CONFIG,p=>p.z>=-2)
  expect(car.z).toBeGreaterThan(-1.8)
  expect(car.driveSpeed).toBeLessThan(0)
  for(let i=0;i<10;i++)updateBicycle(car,{forward:-1,right:0,run:false},.1,flat,CAR_CONFIG)
  expect(car.speed).toBeCloseTo(0)
})
test('enter, drive and exit using the car profile without teleporting during movement',()=>{
  const player=createPlayer(flat.surface),mobility=createMobility({x:0,z:0},flat.surface)
  const profile={config:CAR_CONFIG,label:'Carro',id:'mobility/car',mountRange:3.1,exitDistance:2.6,canDrive:()=>true}
  Object.assign(player,{x:2.6,z:0,y:.03,grounded:true,speed:0})
  expect(toggleTransport(mobility,player,flat,profile)).toBe(true)
  expect(mobility.mode).toBe('bicycle')
  for(let i=0;i<20;i++)updateMobility(mobility,player,{forward:1,right:0,run:false},0,.1,flat,profile)
  expect(player.distance).toBeGreaterThan(1)
  expect(toggleTransport(mobility,player,flat,profile)).toBe(true)
  for(let i=0;i<30&&mobility.mode==='bicycle';i++)updateMobility(mobility,player,{forward:0,right:0,run:false},0,.1,flat,profile)
  expect(mobility.mode).toBe('foot')
  expect(Math.hypot(player.x-mobility.bicycle.x,player.z-mobility.bicycle.z)).toBeCloseTo(2.6)
})
test('car visual follows anchor and fits conservative collision circle',()=>{
  const visual=createCarVisual(),state=createBicycle({x:12,z:-3},()=>0)
  try{
    visual.update(state)
    expect(visual.model.position.toArray()).toEqual([12,.03,-3])
    const size=new Box3().setFromObject(visual.model).getSize(new Vector3())
    expect(Math.hypot(size.x,size.z)/2).toBeLessThan(CAR_CONFIG.radius)
  }finally{disposeCharacter(visual.model)}
})
