import {expect,test} from 'vitest'
import {createCoordinateSystem} from '../graphics-lab/coordinates'
import {createPlayer} from '../graphics-lab/player'
import {createMobility} from '../graphics-lab/mobility'
import type {MobilityWorld} from '../graphics-lab/bicycle'
import type {LabData} from '../graphics-lab/geography'
import {cityRoads,createCityFleet,findCityCarSpawn} from './cityMobility'

const coordinates=createCoordinateSystem({longitude:-48.54975,latitude:-27.5975,altitude:13.496})
const geo=(x:number,z:number):[number,number]=>{const p=coordinates.toGeo({x,z,y:0});return [p.longitude,p.latitude]}
const data:LabData={
  coordinates,bounds:{minX:-500,maxX:500,minZ:-500,maxZ:500},ground:()=>0,
  geography:{schema:1,origin:[-48.54975,-27.5975],bbox:[-48.56,-27.61,-48.54,-27.58],capturedAt:'2026-12-16',source:'synthetic fixture',license:'ODbL-1.0',features:[
    {id:'way/1',version:1,tags:{highway:'residential',width:'8'},geometry:{type:'LineString',coordinates:[geo(0,20),geo(0,-450)]}},
    {id:'way/2',version:1,tags:{highway:'footway',width:'2'},geometry:{type:'LineString',coordinates:[geo(12,20),geo(12,-450)]}}
  ]},
  elevation:{size:2,bbox:[-48.56,-27.61,-48.54,-27.58],originAltitude:13.496,values:[13.496,13.496,13.496,13.496],source:'fixture'}
}
const world:MobilityWorld={playable:data.bounds,surface:()=>0,slope:()=>({x:0,z:0}),collisionSource:{query:()=>[]}}
test('surface classification uses regional data beyond the Praça XV bounds',()=>{
  const roads=cityRoads(data)
  expect(roads.classify({x:0,z:-300})).toBe('road')
  expect(roads.classify({x:5,z:-300})).toBe('pavement')
  expect(roads.classify({x:12,z:-300})).toBe('pavement')
  expect(roads.classify({x:30,z:-300})).toBe('offroad')
})
test('initial car is supported and can drive past the original V2 extent',()=>{
  const p=createPlayer(world.surface);Object.assign(p,{x:0,z:0,y:.03})
  const bike=createMobility({x:6,z:0},world.surface)
  const fleet=createCityFleet(bike,p,world,()=>data)
  expect(findCityCarSpawn(cityRoads(data),p,bike.bicycle,world)).toBeDefined()
  expect(fleet.startInCar()).toBe(true)
  expect(fleet.mode()).toBe('car')
  for(let i=0;i<150;i++)fleet.update({forward:1,right:0,run:false},0,.1)
  expect(p.z).toBeLessThan(-153)
  expect(p.speed*3.6).toBeCloseTo(80)
  expect(fleet.snapshot().parked).toEqual({x:6,z:0})
})
test('missing regional ground never becomes a traversable floor',()=>{
  const w:MobilityWorld={...world,surface:(_x,z)=>z< -70?NaN:0}
  const p=createPlayer(w.surface),bike=createMobility({x:6,z:0},w.surface)
  const fleet=createCityFleet(bike,p,w,()=>data)
  expect(fleet.startInCar()).toBe(true)
  for(let i=0;i<120;i++)fleet.update({forward:1,right:0,run:false},0,.1)
  expect(p.z).toBeGreaterThan(-70)
  expect(Number.isFinite(p.y)).toBe(true)
  expect(p.collision).toBe('stream/unsupported')
})
