import {buildV2PedestrianGraph} from '../features/praca-v2/pedestrianNetwork'
import {pedestrianClear} from '../features/graphics-lab/pedestrianGraph'
import {createPedestrians,stepPedestrians} from '../features/graphics-lab/pedestrians'
import {sidewalkRise,CURB_HEIGHT} from '../features/praca-v2/sidewalks'
import {expect,test} from 'vitest'
import {blocked,moveWithCollisions,PLAYER_RADIUS} from '../features/graphics-lab/physics'
import {updatePlayer,stopPlayer,PLAYER_CONFIG} from '../features/graphics-lab/player'
import {createExplorationWorld,createV2Mobility,explorationBounds,ground} from './pracaV2Exploration'
import {toggleTransport,updateMobility,pauseMobility} from '../features/graphics-lab/mobility'
import {BICYCLE_CONFIG} from '../features/graphics-lab/bicycle'
import {createTransportFleet,SCOOTER_CONFIG} from '../features/praca-v2/transportFleet'
import survey from '../features/praca-v2/survey.json'
import {signalPlacements,SIGNAL_RADIUS} from '../features/praca-v2/streetFurniture'
import {centralStair,palaceEntrance} from '../features/praca-v2/cathedralGrade'

test('spawn on a mapped path junction is free and can walk and run at real scale',()=>{
  const w=createExplorationWorld(),p=w.player
  expect(w.colliders.every(c=>!blocked(p,c))).toBe(true)
  expect([p.x,p.z]).toEqual([6.7824,23.7805])
  const start=p.z
  for(let i=0;i<120;i++)updatePlayer(p,{forward:1,right:0,run:false},0,1/60,w.source,w.bounds,ground)
  expect(p.z).toBeLessThan(start-2)
  expect(p.distance).toBeGreaterThan(2)
  expect(p.speed).toBeCloseTo(1.5,1)
  expect(p.animation).toBe('walk')
  const before=p.distance
  for(let i=0;i<120;i++)updatePlayer(p,{forward:1,right:0,run:true},0,1/60,w.source,w.bounds,ground)
  expect(p.distance-before).toBeGreaterThan(5)
  expect(p.animation).toBe('run')
  expect(p.speed).toBeCloseTo(4.5,1)
  expect(p.y).toBeCloseTo(ground(p.x,p.z)+PLAYER_CONFIG.groundClearance,4)
  stopPlayer(p)
  expect(p.speed).toBe(0)
  expect(p.animation).toBe('idle')
})
test('all mapped building footprints, including partial records, guard movement',()=>{
  const w=createExplorationWorld()
  const expected=survey.records.filter(r=>r.type==='Polygon'&&['building','equipment','monument'].includes(r.category))
  for(const r of expected){
    const c=w.colliders.find(c=>c.id===r.id)
    expect(c?.type).toBe('polygon')
    if(c?.type==='polygon')expect(c.rings[0]).toEqual(r.paths[0].slice(0,-1).map(([x,z])=>({x,z})))
  }
  const fig=w.colliders.find(c=>c.id==='node/5711754286')!
  const tree=survey.records.find(r=>r.id===fig.id)!
  const [x,z]=tree.anchor
  const hit=moveWithCollisions({x:x+8,z},-20,0,w.source,w.bounds)
  expect(hit.collision).toBe(fig.id)
  expect(hit.point.x).toBeGreaterThan(x+4.85+PLAYER_RADIUS-.001)
  expect(blocked(hit.point,fig)).toBe(false)
})
test('rectangular DEM guard is continuous and ground outside is unsupported',()=>{
  const b=explorationBounds
  const hit=moveWithCollisions({x:b.maxX-3,z:0},100,0,[],b)
  expect(hit.boundary).toBe(true)
  expect(hit.point.x).toBeLessThanOrEqual(b.maxX-PLAYER_RADIUS)
  expect(Number.isFinite(ground(hit.point.x,hit.point.z))).toBe(true)
  expect(Number.isNaN(ground(b.maxX+2,0))).toBe(true)
})

test('player climbs the mapped central stair and cannot enter the solid cathedral',()=>{
  const w=createExplorationWorld(),p=w.player
  const {upper,lower,length}=centralStair
  const ux=(upper[0]-lower[0])/length,uz=(upper[1]-lower[1])/length
  const x=lower[0]-ux*.5,z=lower[1]-uz*.5
  Object.assign(p,{x,z,y:ground(x,z)+PLAYER_CONFIG.groundClearance})
  const yaw=Math.atan2(-ux,-uz)
  const startY=p.y
  for(let i=0;i<540;i++)updatePlayer(p,{forward:1,right:0,run:false},yaw,1/60,w.source,w.bounds,ground)
  expect(Math.hypot(p.x-upper[0],p.z-upper[1])).toBeLessThan(1.2)
  expect(p.y-startY).toBeGreaterThan(.7)
  expect(p.collision).toBe('way/131337293')
  const church=w.colliders.find(c=>c.id==='way/131337293')!
  expect(blocked(p,church)).toBe(false)
})

test('player reaches the palace exterior without crossing its solid footprint',()=>{
  const w=createExplorationWorld(),p=w.player
  const {x,z,nx,nz}=palaceEntrance
  const sx=x+nx*6,sz=z+nz*6
  Object.assign(p,{x:sx,z:sz,y:ground(sx,sz)+PLAYER_CONFIG.groundClearance})
  expect(w.colliders.every(c=>!blocked(p,c))).toBe(true)
  const yaw=Math.atan2(nx,nz)
  for(let i=0;i<420;i++)updatePlayer(p,{forward:1,right:0,run:false},yaw,1/60,w.source,w.bounds,ground)
  expect(Math.hypot(p.x-x,p.z-z)).toBeLessThan(1)
  expect(p.collision).toBe('way/150819853')
  expect(blocked(p,w.colliders.find(c=>c.id==='way/150819853')!)).toBe(false)
  expect(p.y).toBeCloseTo(ground(p.x,p.z)+PLAYER_CONFIG.groundClearance,4)
})

test('rendered signal supports are guarded by matching physical circles',()=>{
  const w=createExplorationWorld()
  for(const p of signalPlacements()){
    const c=w.colliders.find(c=>c.id===p.id)!
    expect(c.type).toBe('circle')
    if(c.type==='circle'){
      expect(c.center).toEqual({x:p.x,z:p.z})
      expect(c.radius).toBe(SIGNAL_RADIUS)
      expect(blocked({x:p.x,z:p.z},c)).toBe(true)
    }
  }
})

test('V2 bicycle starts close by, can mount, pedal, brake and dismount without entering obstacles',()=>{
  const world=createExplorationWorld(),p=world.player
  const {mobility:m,mobilityWorld:w}=createV2Mobility(world)
  expect(Math.hypot(p.x-m.bicycle.x,p.z-m.bicycle.z)).toBeLessThanOrEqual(2.4)
  expect(world.colliders.every(c=>!blocked(m.bicycle,c,BICYCLE_CONFIG.radius))).toBe(true)
  expect(toggleTransport(m,p,w)).toBe(true)
  expect(m.mode).toBe('bicycle')
  for(let i=0;i<120;i++)updateMobility(m,p,{forward:1,right:0,run:false},0,1/60,w)
  expect(p.distance).toBeGreaterThan(1)
  expect(p.speed).toBeGreaterThan(0)
  expect(p.speed).toBeLessThanOrEqual(BICYCLE_CONFIG.maxSpeed+.01)
  expect(m.bicycle.wheelAngle).toBeGreaterThan(0)
  expect(toggleTransport(m,p,w)).toBe(true)
  for(let i=0;i<180&&m.mode==='bicycle';i++)updateMobility(m,p,{forward:1,right:0,run:false},0,1/60,w)
  expect(m.mode).toBe('foot')
  expect(p.speed).toBe(0)
  expect(world.colliders.every(c=>!blocked(p,c))).toBe(true)
  expect(Math.hypot(p.x-m.bicycle.x,p.z-m.bicycle.z)).toBeCloseTo(1.5,5)
  pauseMobility(m,p)
})

test('V2 fleet keeps both vehicles distinct and supports scooter selection, braking and safe parking',()=>{
  const world=createExplorationWorld(),p=world.player
  const {mobility,mobilityWorld}=createV2Mobility(world)
  const fleet=createTransportFleet(mobility,p,mobilityWorld)
  const bike=fleet.snapshot().parked, scooter=fleet.snapshot().scooter
  expect(fleet.snapshot().near).toBe(true)
  expect(fleet.snapshot().nearScooter).toBe(true)
  expect(Math.hypot(bike.x-scooter.x,bike.z-scooter.z)).toBeGreaterThan(BICYCLE_CONFIG.radius+SCOOTER_CONFIG.radius)
  expect(SCOOTER_CONFIG.maxStepHeight).toBeLessThan(BICYCLE_CONFIG.maxStepHeight)
  expect(fleet.interact('scooter')).toBe(true)
  expect(fleet.mode()).toBe('scooter')
  for(let i=0;i<90;i++)fleet.update({forward:1,right:0,run:false},0,1/60)
  expect(p.distance).toBeGreaterThan(.5)
  expect(p.speed).toBeLessThanOrEqual(SCOOTER_CONFIG.maxSpeed+.01)
  expect(fleet.vehicles.scooter.bicycle.wheelAngle).toBeGreaterThan(0)
  expect(fleet.snapshot().parked).toEqual(bike)
  expect(fleet.interact()).toBe(true)
  for(let i=0;i<180&&fleet.mode()==='scooter';i++)fleet.update({forward:0,right:0,run:false},0,1/60)
  expect(fleet.mode()).toBe('foot')
  expect(p.speed).toBe(0)
  expect(world.colliders.every(c=>!blocked(p,c))).toBe(true)
  expect(fleet.snapshot().parked).toEqual(bike)
  expect(fleet.snapshot().nearScooter).toBe(true)
  fleet.pause()
})

test('V2 pedestrians use supported public paths and estimated sidewalks, not invented road links',()=>{
  const w=createExplorationWorld(),support={bounds:w.bounds,ground,collisions:w.source}
  const graph=buildV2PedestrianGraph(support)
  expect(graph.nodes.length).toBeGreaterThan(30)
  expect(graph.nodes.some(n=>n.estimated&&n.links.length>0)).toBe(true)
  expect(graph.nodes.some(n=>!n.estimated&&n.links.length>0)).toBe(true)
  for(const n of graph.nodes){
    expect(Number.isFinite(ground(n.x,n.z))).toBe(true)
    expect(pedestrianClear(n,n,support)).toBe(true)
    if(n.estimated)expect(sidewalkRise(n.x,n.z)).toBe(CURB_HEIGHT)
    for(const id of n.links){
      const m=graph.byId.get(id)!
      expect(m.links).toContain(n.id)
      expect(pedestrianClear(n,m,support)).toBe(true)
      if(n.estimated||m.estimated){
        const count=Math.max(1,Math.ceil(Math.hypot(n.x-m.x,n.z-m.z)/.15))
        for(let i=0;i<=count;i++)expect(sidewalkRise(n.x+(m.x-n.x)*i/count,n.z+(m.z-n.z)*i/count)).toBe(CURB_HEIGHT)
      }
    }
  }
  const state=createPedestrians(43017),player=w.player
  const input={player,bicycle:{x:player.x+2,z:player.z},riding:false,daylight:1,rain:0,profile:'low' as const,visible:()=>false}
  for(let i=0;i<1200;i++)stepPedestrians(state,graph,support,input,.05)
  expect(state.agents.length).toBeGreaterThan(0)
  expect(state.agents.length).toBeLessThanOrEqual(8)
  expect(state.agents.some(a=>a.distance>0)).toBe(true)
  for(const a of state.agents)expect(pedestrianClear(a,a,support)).toBe(true)
  state.enabled=false
  for(let i=0;i<60;i++)stepPedestrians(state,graph,support,input,.05)
  expect(state.agents).toHaveLength(0)
})
