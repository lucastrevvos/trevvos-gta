import {expect,test} from 'vitest'
import {CAR_CONFIG,carCanDrive,findCarParking} from './carRoad'
import {createCarVisual} from './carVisual'
import {createBicycle,updateBicycle,type MobilityWorld} from '../graphics-lab/bicycle'
import {createMobility} from '../graphics-lab/mobility'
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
test('fleet preserves parked vehicles and enters/exits a car without moving the others',()=>{
  const player=createPlayer(flat.surface)
  const parking=findCarParking({x:0,z:0},flat,[])
  expect(parking).toBeDefined()
  // Place the test pedestrian at a legal road parking candidate only for this unit test.
  Object.assign(player,{x:parking!.x+2.9,z:parking!.z,y:.03,grounded:true})
  const bike=createMobility({x:player.x+1.85,z:player.z},flat.surface)
  const fleet=createTransportFleet(bike,player,flat)
  expect(fleet.vehicles.car).toBeDefined()
  const car=fleet.vehicles.car!.bicycle
  const before=fleet.snapshot()
  Object.assign(player,{x:car.x+2.6,z:car.z,y:.03,grounded:true,speed:0})
  expect(fleet.interact('car')).toBe(true)
  expect(fleet.mode()).toBe('car')
  expect(fleet.interact()).toBe(true)
  expect(fleet.mode()).toBe('foot')
  expect(fleet.snapshot().parked).toEqual(before.parked)
  expect(fleet.snapshot().scooter).toEqual(before.scooter)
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
