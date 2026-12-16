import {expect,test} from 'vitest'
import {buildTrafficRoutes,makeTrafficRoute,routePosition,createTrafficAgent,stepTraffic,trafficColliders,TRAFFIC_RADIUS,type TrafficSupport} from './traffic'
import {createExplorationWorld} from '../../app/pracaV2Exploration'
import type {RoadSegment} from './roadSurfaces'

const flat:TrafficSupport={bounds:{minX:-100,maxX:100,minZ:-100,maxZ:100},ground:()=>0,collisions:{query:()=>[]}}
const straight=makeTrafficRoute('fixture','fixture',[{x:0,z:0},{x:0,z:-60}])
const segment=(a:number[],b:number[]):RoadSegment=>({id:'synthetic',name:'Fixture',surface:'asphalt',a,b,width:6,widthSource:'test'})
test('actual mapped streets supply at least one obstacle-checked corridor',()=>{
  const w=createExplorationWorld()
  const routes=buildTrafficRoutes({bounds:w.bounds,ground:w.ground,collisions:w.source})
  expect(routes.length).toBeGreaterThan(0)
  expect(routes.every(r=>r.length>=12)).toBe(true)
})
test('route builder splits gaps and unsupported surfaces rather than bridging them',()=>{
  const routes=buildTrafficRoutes(flat,[segment([0,0],[0,-40]),segment([0,-45],[0,-60])],p=>p.z>-15||p.z<-20)
  expect(routes.length).toBe(3)
  expect(routes.every(r=>r.points.every(p=>p.z>-15||p.z<-20))).toBe(true)
  expect(routes.every(r=>r.points.slice(1).every((p,i)=>Math.hypot(p.x-r.points[i].x,p.z-r.points[i].z)<=.51))).toBe(true)
})
test('NPC follows a mapped route, slows for obstacle, resumes and stops at end',()=>{
  const a=createTrafficAgent('a',straight,0,flat)
  for(let i=0;i<100;i++)stepTraffic([a],flat,[{id:'parked',x:0,z:-20,radius:TRAFFIC_RADIUS}],.1)
  expect(a.distance).toBeGreaterThan(5)
  expect(a.along).toBeLessThan(20-2*TRAFFIC_RADIUS+.01)
  expect(a.speed).toBeCloseTo(0,1)
  expect(trafficColliders([a])).toHaveLength(1)
  for(let i=0;i<160;i++)stepTraffic([a],flat,[],.1)
  expect(a.along).toBeGreaterThan(59.5)
  expect(a.speed).toBeLessThan(.2)
  expect(a.x).toBe(0)
  expect(routePosition(straight,100).z).toBe(-60)
})
test('following cars maintain conservative body separation',()=>{
  const a=createTrafficAgent('a',straight,0,flat),b=createTrafficAgent('b',straight,12,flat)
  for(let i=0;i<180;i++){
    stepTraffic([a,b],flat,[],.1)
    expect(Math.hypot(a.x-b.x,a.z-b.z)).toBeGreaterThanOrEqual(2*TRAFFIC_RADIUS-.001)
  }
  expect(a.distance).toBeGreaterThan(0)
})
