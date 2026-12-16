import {expect,test} from 'vitest'
import {Box3,Vector3} from 'three'
import {bridgeAt,bridgeCanDrive,bridgeGeo,bridgeLength,bridgeProjection,bridgeSurface,bridgeWorld,createBridgeVisual} from './bridgeModel'
import {createBicycle} from '../graphics-lab/bicycle'
import {updateCar} from '../praca-v2/carPhysics'
import {CAR_CONFIG} from '../praca-v2/carRoad'
import {disposeCharacter} from '../../shared/avatarAsset'
import {readFileSync} from 'node:fs'

test('pinned OSM axis is preserved and only deck offers support',()=>{
  const source=JSON.parse(readFileSync('scripts/geography/district-source.json','utf8'))
  const way=source.ways.find((w:{id:string})=>w.id==='way/687688904')
  expect(bridgeGeo).toEqual(way.nodes.map((id:string)=>source.nodes[id]).reverse())
  expect(bridgeLength).toBeGreaterThan(790)
  expect(bridgeLength).toBeLessThan(850)
  for(let s=0;s<=bridgeLength;s+=10){
    const p=bridgeAt(s)
    expect(bridgeSurface(p.x,p.z)).toBeCloseTo(p.y,6)
    expect(bridgeSurface(p.x+Math.cos(p.heading)*15,p.z+Math.sin(p.heading)*15)).toBeNaN()
  }
  expect(bridgeCanDrive(bridgeAt(0))).toBe(false)
  expect(bridgeCanDrive(bridgeAt(bridgeLength))).toBe(false)
})
test('arcade car can follow the entire surveyed axis without teleports or leaving deck',()=>{
  const start=bridgeAt(5),car=createBicycle(start,bridgeSurface),world=bridgeWorld()
  car.heading=start.heading
  let steps=0
  for(;steps<4000&&bridgeProjection(car).along<bridgeLength-4;steps++){
    const p=bridgeProjection(car),target=bridgeAt(Math.min(bridgeLength,p.along+12))
    const heading=Math.atan2(target.x-car.x,car.z-target.z),error=Math.atan2(Math.sin(heading-car.heading),Math.cos(heading-car.heading))
    updateCar(car,{forward:1,right:Math.max(-1,Math.min(1,error*3)),run:false},.05,world,{...CAR_CONFIG,maxSpeed:10},bridgeCanDrive,()=> 'road')
    expect(bridgeCanDrive(car)).toBe(true)
    expect(Number.isFinite(car.y)).toBe(true)
  }
  expect(bridgeProjection(car).along).toBeGreaterThan(bridgeLength-5)
  expect(car.distance).toBeGreaterThan(bridgeLength-15)
})
test('guard prevents motion into water even with full throttle',()=>{
  const start=bridgeAt(350),car=createBicycle(start,bridgeSurface),world=bridgeWorld()
  car.heading=start.heading+Math.PI/2
  car.driveSpeed=CAR_CONFIG.maxSpeed
  for(let i=0;i<30;i++)updateCar(car,{forward:1,right:0,run:false},.1,world,CAR_CONFIG,bridgeCanDrive,()=> 'road')
  expect(bridgeCanDrive(car)).toBe(true)
  expect(bridgeProjection(car).distance).toBeLessThanOrEqual(6-CAR_CONFIG.radius)
  expect(car.collision).toBe('road/restricted')
})
test('instanced visual spans full axis and stays bounded',()=>{
  const model=createBridgeVisual()
  try{
    expect(model.children.length).toBe(4)
    const size=new Box3().setFromObject(model).getSize(new Vector3())
    expect(size.x).toBeGreaterThan(790)
    expect(size.y).toBeGreaterThan(70)
  }finally{disposeCharacter(model)}
})
