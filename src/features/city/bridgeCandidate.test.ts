import {existsSync,readFileSync} from 'node:fs'
import {expect,test} from 'vitest'
import {createLabData,parseElevation,parseGeography} from '../graphics-lab/geography'
import {parseCatalog} from '../graphics-lab/regionData'
import {parseCoastalMask} from '../graphics-lab/coast'
import {createWorld,type LabWorld} from '../graphics-lab/world'
import {regionId} from '../graphics-lab/streaming'
import {disposeCharacter} from '../../shared/avatarAsset'
import {bridgeAt,bridgeLength,bridgeProjection} from './bridgeModel'
import {createBridgePassage} from './bridgePassage'
import {createBicycle} from '../graphics-lab/bicycle'
import {updateCar} from '../praca-v2/carPhysics'
import {CAR_CONFIG} from '../praca-v2/carRoad'
import type {MobilityWorld} from '../graphics-lab/bicycle'

const root='public/data/graphics-lab/coastal-mainland/'
const present=existsSync(root+'catalog.json')
function extended(s:number){
  const p=bridgeAt(s),extra=s<0?s:s>bridgeLength?s-bridgeLength:0
  return {...p,x:p.x+Math.sin(p.heading)*extra,z:p.z-Math.cos(p.heading)*extra}
}
test.runIf(present)('audited candidate: drive the complete elevated axis across actual terrain, physical footprints and both landings',()=>{
  const read=(file:string)=>JSON.parse(readFileSync(root+file,'utf8'))
  const catalog=parseCatalog(read('catalog.json'),true)
  expect(catalog.regions).toHaveLength(38)
  const worlds=new Map<string,LabWorld>()
  const ids=new Set(Array.from({length:Math.ceil(bridgeLength/2)+10},(_,i)=>regionId(extended(-8+i*2))))
  try{
    for(const id of ids){
      const spec=catalog.regions.find(r=>r.id===id)!
      expect(spec).toBeDefined()
      const p=read(spec.file),g=parseGeography(p.geography),e=parseElevation(p.elevation)
      const data={...createLabData({...g,bbox:e.bbox},e),geography:g,bounds:spec.bounds,coast:parseCoastalMask(p.coast)}
      worlds.set(id,createWorld(data,true,{regional:true,ownedIds:new Set<string>(p.owned),elevatedBridge:true}))
    }
    const at=(x:number,z:number)=>worlds.get(regionId({x,z}))
    const ready=(x:number,z:number)=>worlds.has(regionId({x,z}))
    const base:MobilityWorld={playable:catalog.bounds,surface:(x,z)=>at(x,z)?.surface(x,z)??NaN,slope:(x,z)=>at(x,z)?.slope(x,z)??{x:0,z:0},collisionSource:{query:box=>[...worlds.entries()].flatMap(([id,w])=>{
      const r=catalog.regions.find(r=>r.id===id)!.bounds
      return r.minX<=box.maxX&&r.maxX>=box.minX&&r.minZ<=box.maxZ&&r.maxZ>=box.minZ?w.collisionSource.query(box):[]
    })}}
    const passage=createBridgePassage(base,ready)
    for(const direction of [1,-1] as const){
      const initial=extended(direction===1?-4:bridgeLength+4),car=createBicycle(initial,base.surface)
      car.heading=initial.heading+(direction===-1?Math.PI:0)
      expect(car.grounded).toBe(true)
      for(let i=0;i<5000;i++){
        const s=bridgeProjection(car).along,target=extended(s+direction*9)
        const heading=Math.atan2(target.x-car.x,car.z-target.z),error=Math.atan2(Math.sin(heading-car.heading),Math.cos(heading-car.heading))
        updateCar(car,{forward:1,right:Math.max(-1,Math.min(1,error*3)),run:false},.05,passage.worldFor(car,base),{...CAR_CONFIG,maxSpeed:8},p=>passage.canDrive(car,p),()=> 'road')
        if(!bridgeProjection(car).interior&&car.distance>bridgeLength)break
      }
      expect(car.distance,'distance, last position '+JSON.stringify({x:car.x,z:car.z,collision:car.collision,groundBlock:car.groundBlock})).toBeGreaterThan(bridgeLength)
      expect(passage.onDeck(car)).toBe(false)
      expect(Number.isFinite(base.surface(car.x,car.z))).toBe(true)
      expect(bridgeProjection(car).along).toBeCloseTo(direction===1?bridgeLength:0,1)
    }
  }finally{for(const w of worlds.values())disposeCharacter(w.root,Object.values(w.materials).flat())}
},120000)
