import {expect,test} from 'vitest'
import {blocked,moveWithCollisions,PLAYER_RADIUS} from '../features/graphics-lab/physics'
import {updatePlayer,stopPlayer,PLAYER_CONFIG} from '../features/graphics-lab/player'
import {createExplorationWorld,explorationBounds,ground} from './pracaV2Exploration'
import survey from '../features/praca-v2/survey.json'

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
