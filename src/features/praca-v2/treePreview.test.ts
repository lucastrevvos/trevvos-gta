import {expect,test} from 'vitest'
import {Box3,InstancedMesh} from 'three'
import {createTreePreview,reviewTree} from './treePreview'
import {artAltitude} from './cathedralGrade'
import {dem} from './terrainModel'
import {disposeCharacter} from '../../shared/avatarAsset'
import type {InventoryObject} from './editorModel'
const tree:InventoryObject={id:'fixture',category:'tree',name:'Árvore sintética',points:[[15,0]],width:5,length:0,height:10,rotation:0,source:'Fixture sintética de teste',date:'2026-12-16',uncertainty:1,status:'observed',notes:'Somente teste'}
test('unverified or invalid vegetation is not accepted',()=>{
  expect(reviewTree(tree).eligible).toBe(true)
  expect(reviewTree({...tree,status:'estimated'}).eligible).toBe(false)
  expect(reviewTree({...tree,source:'google maps'}).eligible).toBe(false)
  expect(reviewTree({...tree,width:0}).eligible).toBe(false)
  expect(reviewTree({...tree,points:[[100,100]]}).eligible).toBe(false)
})
test('tree and palm preview preserve the supplied anchor and terrain support',()=>{
  for(const category of ['tree','palm'] as const){
    const root=createTreePreview({...tree,category})
    try{
      expect(root.position.x).toBe(15)
      expect(root.position.z).toBe(0)
      expect(root.position.y).toBeCloseTo(artAltitude(15,0)!-dem.originAltitude,8)
      expect(root.children.some(o=>o instanceof InstancedMesh)).toBe(true)
      expect(new Box3().setFromObject(root).max.y-root.position.y).toBeGreaterThan(7)
      expect(root.userData.previewOnly).toBe(true)
    }finally{disposeCharacter(root)}
  }
})
