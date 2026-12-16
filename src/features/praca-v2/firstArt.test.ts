import { expect,test } from 'vitest'
import { Box3,InstancedMesh,Mesh,Vector3 } from 'three'
import { FIGUEIRA,createFigueira,mappedPavingSegments,pavingMask,stoneTextures } from './firstArt'
import { altitude,dem } from './terrainModel'
import survey from './survey.json'

test('art uses mapped pedestrian IDs and keeps the tree at its geographic anchor',()=>{
  const records=new Map(survey.records.map(r=>[r.id,r]))
  const paths=mappedPavingSegments()
  expect(paths.length).toBeGreaterThan(0)
  for(const p of paths){
    expect(records.get(p.id)?.inside).toBe(true)
    expect(['footway','path','pedestrian']).toContain(records.get(p.id)?.tags.highway)
    expect(p.width).toBeGreaterThan(0)
  }
  const tree=createFigueira()
  try{
    expect(tree.name).toBe('node/5711754286')
    expect(tree.position.x).toBe(survey.records.find(r=>r.id===tree.name)?.anchor[0])
    expect(tree.position.z).toBe(FIGUEIRA.z)
    expect(tree.position.y).toBeCloseTo(altitude(FIGUEIRA.x,FIGUEIRA.z)!-dem.originAltitude,8)
    const bounds=new Box3().setFromObject(tree)
    expect(bounds.max.y-tree.position.y).toBeLessThanOrEqual(13.5)
    expect(bounds.max.y-tree.position.y).toBeGreaterThan(10)
    const size=bounds.getSize(new Vector3())
    expect(size.x).toBeGreaterThan(15)
    expect(size.x).toBeLessThan(32)
    const leaves=tree.children.find(o=>o instanceof InstancedMesh)
    expect(leaves).toBeInstanceOf(InstancedMesh)
    expect((leaves as InstancedMesh).count).toBeLessThan(32000)
  }finally{tree.traverse(o=>{if(o instanceof Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose()}})}
})
test('original stone maps are deterministic and mask does not fill the entire plaza',()=>{
  const a=stoneTextures(64),b=stoneTextures(64),mask=pavingMask(256)
  try{
    expect(a.map.image.data).toEqual(b.map.image.data)
    expect(a.bump.image.data).toEqual(b.bump.image.data)
    const data=mask.image.data
    if(!data)throw Error('missing mask')
    let filled=0
    for(let i=1;i<data.length;i+=4)if(data[i]===255)filled++
    expect(filled).toBeGreaterThan(0)
    expect(filled).toBeLessThan(256*256*.25)
  }finally{for(const t of [a.map,a.bump,b.map,b.bump,mask])t.dispose()}
})
