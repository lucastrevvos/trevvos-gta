import {expect,test} from 'vitest'
import {buildMissions,createMissionSession,readMissionProgress,MISSION_SAVE_KEY,type Mission} from './missions'
import {createExplorationWorld} from '../../app/pracaV2Exploration'
import {pedestrianClear} from '../graphics-lab/pedestrianGraph'

const fixture:Mission={id:'memorias',title:'Memórias',description:'Teste',xp:150,targets:[{id:'a',name:'A',source:'fixture',x:1,z:0},{id:'b',name:'B',source:'fixture',x:10,z:0}]}
test('mapped missions have accessible public path arrival points',()=>{
  const w=createExplorationWorld(),support={bounds:w.bounds,ground:w.ground,collisions:w.source}
  const missions=buildMissions(support)
  expect(missions.some(m=>m.id==='figueira')).toBe(true)
  expect(missions.some(m=>m.id==='memorias')).toBe(true)
  expect(missions.every(m=>m.targets.every(t=>pedestrianClear(t,t,support)))).toBe(true)
})
test('sequential objectives require grounded pedestrian arrival and grant XP once',()=>{
  const values=new Map<string,string>(),store={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value)}}
  const s=createMissionSession([fixture],store),a={x:1,z:0,speed:0,grounded:true},b={...a,x:10}
  expect(s.start('memorias')).toBe(true)
  for(let i=0;i<4;i++)s.update(a,'car',.2)
  expect(s.snapshot(a).active?.step).toBe(1)
  for(let i=0;i<4;i++)s.update(b,'foot',.2)
  expect(s.snapshot(b).active?.step).toBe(1)
  for(let i=0;i<3;i++)s.update(a,'foot',.2)
  expect(s.snapshot(a).active?.step).toBe(2)
  for(let i=0;i<3;i++)s.update(b,'foot',.2)
  expect(s.snapshot(b)).toMatchObject({xp:150,level:2,completed:1,active:null,saved:true})
  expect(s.start('memorias')).toBe(false)
  expect(readMissionProgress(values.get(MISSION_SAVE_KEY)!)).toEqual(['memorias'])
  expect(createMissionSession([fixture],store).snapshot(a).xp).toBe(150)
})
test('invalid saves are ignored, canceled missions do not award XP',()=>{
  expect(readMissionProgress('{bad')).toEqual([])
  expect(readMissionProgress(JSON.stringify({version:1,completed:['memorias','memorias','unknown',42]}))).toEqual(['memorias'])
  const s=createMissionSession([fixture])
  s.start('memorias');s.cancel()
  expect(s.snapshot({x:0,z:0})).toMatchObject({active:null,xp:0,completed:0,saved:false})
})
