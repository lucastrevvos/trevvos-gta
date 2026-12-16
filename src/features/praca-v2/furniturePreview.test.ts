import {expect,test} from 'vitest'
import {Box3,Vector3} from 'three'
import {createFurniturePreview,furnitureFootprint,reviewFurniture} from './furniturePreview'
import {createLandscapePreview} from './landscapePreview'
import {urbanWalkAltitude} from './sidewalks'
import {dem} from './terrainModel'
import {disposeCharacter} from '../../shared/avatarAsset'
import type {InventoryObject} from './editorModel'

const bench:InventoryObject={id:'fixture-bench',category:'bench',name:'Banco sintético',points:[[15,0]],width:.6,length:1.8,height:.9,rotation:90,source:'Fixture sintética, não é levantamento',date:'2026-12-16',uncertainty:1,status:'observed',notes:'Somente teste'}
const lamp:InventoryObject={...bench,id:'fixture-lamp',category:'lamp',width:.5,length:.5,height:4}
const bin:InventoryObject={...bench,id:'fixture-bin',category:'bin',width:.45,length:.5,height:.95}
test('requires observed source, dimensions and in-plaza footprint',()=>{
  expect(reviewFurniture(bench).eligible).toBe(true)
  expect(reviewFurniture({...bench,status:'estimated'}).eligible).toBe(false)
  expect(reviewFurniture({...bench,source:'google maps'}).eligible).toBe(false)
  expect(reviewFurniture({...bench,height:0}).eligible).toBe(false)
  expect(reviewFurniture({...bench,points:[[100,100]]}).eligible).toBe(false)
  expect(furnitureFootprint(bench)[0][0]).toBeCloseTo(15.3)
  expect(furnitureFootprint(bench)[0][1]).toBeCloseTo(-.9)
})
test('models preserve scale, anchor and orientation without entering gameplay',()=>{
  for(const entry of [bench,lamp,bin]){
    const root=createFurniturePreview(entry)
    try{
      expect(root.position.x).toBe(15);expect(root.position.z).toBe(0)
      expect(root.position.y).toBeCloseTo(urbanWalkAltitude(15,0)!-dem.originAltitude,8)
      expect(root.rotation.y).toBeCloseTo(-Math.PI/2)
      const size=new Box3().setFromObject(root).getSize(new Vector3())
      expect(size.x).toBeLessThanOrEqual(entry.width+.01)
      expect(size.z).toBeLessThanOrEqual(entry.length+.01)
      expect(size.y).toBeGreaterThan(entry.height*.9)
      expect(size.y).toBeLessThanOrEqual(entry.height+.01)
      expect(root.userData.previewOnly).toBe(true)
    }finally{disposeCharacter(root)}
  }
  const group=createLandscapePreview([bench,lamp,bin,{...bench,id:'pending',status:'pending'}])
  try{expect(group.children.map(c=>c.name)).toEqual([bench.id,lamp.id,bin.id])}finally{disposeCharacter(group)}
})
