import {expect,test} from 'vitest'
import {Group,Mesh,MeshStandardMaterial} from 'three'
import {createSignalController,routeSignalStops,signalPhase,signalAnchors} from './trafficSignals'
import {makeTrafficRoute,createTrafficAgent,stepTraffic,buildTrafficRoutes,type TrafficSupport} from './traffic'
import {createStreetFurniture,signalPlacements,updateSignalVisual} from './streetFurniture'
import {createExplorationWorld} from '../../app/pracaV2Exploration'
import {disposeCharacter} from '../../shared/avatarAsset'

const flat:TrafficSupport={bounds:{minX:-100,maxX:100,minZ:-100,maxZ:100},ground:()=>0,collisions:{query:()=>[]}}
const route=makeTrafficRoute('fixture','fixture',[{x:0,z:0},{x:0,z:-60}])
const anchors=[{id:'test',x:0,z:-20},{id:'off-route',x:10,z:-20}]
test('cycle has green, yellow and red, wraps deterministically',()=>{
  expect([0,9.9,10,12.9,13,23.9,24].map(t=>signalPhase(t).phase)).toEqual(['green','green','yellow','yellow','red','red','green'])
  expect(signalPhase(14).remaining).toBe(10)
})
test('only surveyed anchors on the validated approach get stop lines',()=>{
  expect(routeSignalStops(route,anchors)).toEqual([{id:'test',at:20,stop:17}])
  const w=createExplorationWorld()
  const routes=buildTrafficRoutes({bounds:w.bounds,ground:w.ground,collisions:w.source})
  const controller=createSignalController();controller.bind(routes)
  const states=controller.snapshot()
  expect(states).toHaveLength(signalAnchors.length)
  expect(states.some(s=>s.controlled)).toBe(true)
})
test('NPC stops on yellow/red, resumes on green and clears a committed approach',()=>{
  const controller=createSignalController(anchors);controller.bind([route])
  for(let i=0;i<70;i++)controller.tick(.2)
  expect(controller.snapshot()[0].phase).toBe('red')
  const a=createTrafficAgent('a',route,0,flat)
  for(let i=0;i<120;i++)stepTraffic([a],flat,[],.1,controller.clearance)
  expect(a.along).toBeGreaterThan(16)
  expect(a.along).toBeLessThanOrEqual(17)
  expect(a.speed).toBeLessThan(.1)
  const committed=createTrafficAgent('b',route,18,flat)
  expect(controller.clearance(committed)).toBe(Infinity)
  for(let i=0;i<55;i++)controller.tick(.2)
  expect(controller.snapshot()[0].phase).toBe('green')
  for(let i=0;i<60;i++)stepTraffic([a],flat,[],.1,controller.clearance)
  expect(a.along).toBeGreaterThan(20)
})
test('each rendered signal has independent emissive lens state',()=>{
  const group=createStreetFurniture()
  try{
    const placements=signalPlacements()
    expect(placements.length).toBeGreaterThan(0)
    const states=placements.map((p,i)=>({id:p.id,x:p.x,z:p.z,phase:i===0?'red' as const:'green' as const,remaining:5,controlled:true}))
    updateSignalVisual(group,states)
    for(const state of states){
      const root=group.getObjectByName(state.id) as Group
      expect(root.userData.state).toBe(state.phase)
      for(let i=0;i<3;i++){
        const lens=root.getObjectByName('signal-lens/'+i) as Mesh
        expect((lens.material as MeshStandardMaterial).emissiveIntensity).toBe(i===(state.phase==='red'?0:2)?1.8:0)
      }
    }
  }finally{disposeCharacter(group)}
})
