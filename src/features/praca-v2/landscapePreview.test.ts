import {expect,test} from 'vitest'
import {Mesh,InstancedMesh,Box3} from 'three'
import {reviewLandscape,createLandscapePreview,GARDEN_OFFSET} from './landscapePreview'
import {artAltitude} from './cathedralGrade'
import {dem} from './terrainModel'
import {disposeCharacter} from '../../shared/avatarAsset'
import type {InventoryObject} from './editorModel'

const base:InventoryObject={id:'fixture-garden',category:'garden',name:'Canteiro sintético',points:[[15,0],[19,0],[19,4],[15,4]],width:0,length:0,height:0,rotation:0,source:'Fixture sintética, não é levantamento',date:'2026-12-16',uncertainty:1,status:'observed',notes:'Somente teste'}
const fence:InventoryObject={...base,id:'fixture-fence',category:'fence',points:[[15,0],[19,0],[19,4]],height:.65}
test('review rejects pending, outside, self-intersecting and unspecified fence height',()=>{
  expect(reviewLandscape(base).eligible).toBe(true)
  expect(reviewLandscape({...base,status:'pending'}).eligible).toBe(false)
  expect(reviewLandscape({...base,points:[[80,0],[84,0],[84,4],[80,4]]}).eligible).toBe(false)
  expect(reviewLandscape({...base,points:[[15,0],[19,4],[15,4],[20,0]]}).eligible).toBe(false)
  expect(reviewLandscape({...fence,height:0}).eligible).toBe(false)
  expect(reviewLandscape(fence).eligible).toBe(true)
})
test('preview is opt-in, keeps exact inventory vertices and follows artistic terrain',()=>{
  const group=createLandscapePreview([base,fence,{...base,id:'pending',status:'pending'}])
  try{
    expect(group.children.map(c=>c.name)).toEqual([base.id,fence.id])
    const garden=group.getObjectByName(base.id) as Mesh
    const p=garden.geometry.attributes.position
    expect(p.count).toBeGreaterThan(6)
    for(let i=0;i<p.count;i++)expect(p.getY(i)).toBeCloseTo(artAltitude(p.getX(i),p.getZ(i))!-dem.originAltitude+GARDEN_OFFSET,4)
    for(const [x,z] of base.points)expect(Array.from({length:p.count},(_,i)=>Math.hypot(p.getX(i)-x,p.getZ(i)-z)).some(d=>d<1e-6)).toBe(true)
    const bars=group.getObjectByName(fence.id)!.children[0] as InstancedMesh
    expect(bars).toBeInstanceOf(InstancedMesh)
    expect(bars.count).toBeGreaterThan(3)
    expect(new Box3().setFromObject(bars).isEmpty()).toBe(false)
    expect(garden.userData.previewOnly).toBe(true)
  }finally{disposeCharacter(group)}
  expect(createLandscapePreview([]).children).toHaveLength(0)
})
