import {expect,test} from 'vitest'
import {createBicycle,type MobilityWorld} from '../graphics-lab/bicycle'
import {updateCar,wheelContacts,grip} from './carPhysics'
import {CAR_CONFIG} from './carRoad'
import {createCarVisual} from './carVisual'
import {disposeCharacter} from '../../shared/avatarAsset'
const world=(surface:MobilityWorld['surface']):MobilityWorld=>({playable:{minX:-500,maxX:500,minZ:-500,maxZ:500},surface,slope:()=>({x:0,z:0}),collisionSource:{query:()=>[]}})
const forward={forward:1,right:0,run:false}
test('car climbs a 12 cm sidewalk and descends onto open terrain',()=>{
  const w=world((_x,z)=>z< -4&&z> -10?.12:0),car=createBicycle({x:0,z:0},w.surface)
  let raised=false,descending=false
  for(let i=0;i<100;i++){
    updateCar(car,forward,.1,w,CAR_CONFIG,undefined,()=> 'pavement')
    if(car.y>.13)raised=true
    if(raised&&!car.grounded)descending=true
    expect(car.groundBlock).toBeNull()
  }
  expect(raised).toBe(true);expect(descending).toBe(true)
  expect(car.z).toBeLessThan(-12)
  expect(car.y).toBeCloseTo(.03)
})
test('high step blocks front wheel before the centre crosses',()=>{
  const w=world((_x,z)=>z< -4?.5:0),car=createBicycle({x:0,z:0},w.surface)
  for(let i=0;i<60;i++)updateCar(car,forward,.1,w,CAR_CONFIG,undefined,()=> 'road')
  expect(car.z).toBeGreaterThanOrEqual(-4+CAR_CONFIG.wheelbase/2)
  expect(car.groundBlock).toBe('step')
})
test('offroad grip reduces acceleration and maximum speed',()=>{
  const w=world(()=>0),road=createBicycle({x:0,z:0},w.surface),dirt=createBicycle({x:0,z:0},w.surface)
  for(let i=0;i<100;i++){
    updateCar(road,forward,.1,w,CAR_CONFIG,undefined,()=> 'road')
    updateCar(dirt,forward,.1,w,CAR_CONFIG,undefined,()=> 'offroad')
  }
  expect(road.speed).toBeCloseTo(CAR_CONFIG.maxSpeed)
  expect(dirt.speed).toBeCloseTo(CAR_CONFIG.maxSpeed*grip.offroad.speed)
  expect(dirt.distance).toBeLessThan(road.distance)
})
test('solid obstacles continue to stop a freely driven car',()=>{
  const w=world(()=>0)
  w.collisionSource={query:()=>[{type:'circle',id:'tree',center:{x:0,z:-7},radius:.5}]}
  const car=createBicycle({x:0,z:0},w.surface)
  for(let i=0;i<60;i++)updateCar(car,forward,.1,w,CAR_CONFIG,undefined,()=> 'offroad')
  expect(car.z).toBeGreaterThanOrEqual(-7+CAR_CONFIG.radius+.5-.01)
  expect(car.collision).toBe('tree')
})
test('four wheel contacts and visual suspension respond independently to a side curb',()=>{
  const surface=(x:number)=>x>0?.12:0,car=createBicycle({x:0,z:0},surface)
  expect(wheelContacts(car,0,surface)).toEqual([0,0,.12,.12])
  const visual=createCarVisual()
  try{
    visual.update(car,surface)
    const wheels=visual.model.children.slice(1)
    expect(wheels).toHaveLength(4)
    expect(wheels[2].position.y-wheels[0].position.y).toBeCloseTo(.12)
  }finally{disposeCharacter(visual.model)}
})

test('80 km/h road cap and stronger braking',()=>{
  const w=world(()=>0),car=createBicycle({x:0,z:0},w.surface)
  for(let i=0;i<60;i++)updateCar(car,forward,.1,w,CAR_CONFIG,undefined,()=> 'road')
  expect(car.speed*3.6).toBeCloseTo(80)
  const start=car.distance
  for(let i=0;i<30;i++)updateCar(car,{forward:-1,right:0,run:false},.1,w,CAR_CONFIG,undefined,()=> 'road')
  expect(car.speed).toBeCloseTo(0)
  expect(car.distance-start).toBeLessThan(29)
})
test('surface transition decelerates and high-speed turning is bounded',()=>{
  const w=world(()=>0),car=createBicycle({x:0,z:0},w.surface)
  car.driveSpeed=CAR_CONFIG.maxSpeed
  updateCar(car,{forward:1,right:1,run:false},.1,w,CAR_CONFIG,undefined,()=> 'road')
  expect(Math.abs(car.heading)).toBeLessThan(.03)
  for(let i=0;i<20;i++)updateCar(car,forward,.1,w,CAR_CONFIG,undefined,()=> 'offroad')
  expect(car.speed*3.6).toBeCloseTo(36)
})
test('full-speed motion still respects continuous obstacle collisions',()=>{
  const w=world(()=>0),car=createBicycle({x:0,z:0},w.surface)
  w.collisionSource={query:()=>[{type:'circle',id:'wall-fixture',center:{x:0,z:-8},radius:.5}]}
  car.driveSpeed=CAR_CONFIG.maxSpeed
  let hit=false
  for(let i=0;i<30;i++){
    updateCar(car,forward,.1,w,CAR_CONFIG,undefined,()=> 'road')
    if(car.collision==='wall-fixture')hit=true
    expect(car.z).toBeGreaterThanOrEqual(-8+CAR_CONFIG.radius+.5-.01)
  }
  expect(hit).toBe(true)
})
