import { expect,test } from 'vitest'
import { Box3,InstancedMesh,Mesh,Vector3 } from 'three'
import { FIGUEIRA,createFigueira,mappedPavingSegments,pavingMask,stoneTextures,createMappedVegetation,mappedTrees,mappedGardens } from './firstArt'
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

test('stage 04 preserves every additional mapped tree and excludes guessed inner gardens',()=>{
  const v=createMappedVegetation()
  const trees=mappedTrees(),gardens=mappedGardens()
  try{
    expect(trees).toHaveLength(13)
    expect(trees.filter(r=>r.inside)).toHaveLength(3)
    expect(gardens).toHaveLength(5)
    expect(gardens.every(r=>!r.inside)).toBe(true)
    expect(v.group.children).toHaveLength(14)
    expect(v.group.getObjectByName(FIGUEIRA.id)).toBeUndefined()
    const leaves:InstancedMesh[]=[]
    for(const r of trees){
      const tree=v.group.getObjectByName(r.id)!
      expect(tree.position.x).toBe(r.anchor[0])
      expect(tree.position.z).toBe(r.anchor[1])
      expect(tree.position.y).toBeCloseTo(altitude(r.anchor[0],r.anchor[1])!-dem.originAltitude,8)
      expect(tree.userData.dimensionsSource).toContain('estimate')
      const leaf=tree.children.find(o=>o instanceof InstancedMesh) as InstancedMesh
      expect(leaf.count).toBe(1200)
      leaves.push(leaf)
      const crown=tree.getObjectByName('Volume interno de copa') as InstancedMesh
      expect(crown).toBeInstanceOf(InstancedMesh)
      expect(crown.count).toBe(25)
      expect(crown.userData.keepFullDetail).toBe(true)
    }
    expect(new Set(leaves.map(l=>l.geometry)).size).toBe(1)
    expect(new Set(leaves.map(l=>l.material)).size).toBe(1)
    expect(v.group.getObjectByName('Jardins OSM do entorno')!.userData.entityIds).toEqual(gardens.map(r=>r.id))
    const data=v.texture.image.data
    if(!data)throw Error('missing garden mask')
    const [minX,minZ,maxX,maxZ]=dem.bounds
    const size=v.texture.image.width
    const figX=Math.floor((FIGUEIRA.x-minX)/(maxX-minX)*size)
    const figZ=Math.floor((FIGUEIRA.z-minZ)/(maxZ-minZ)*size)
    expect(data[(figZ*size+figX)*4+1]).toBe(0)
    expect(data.some((n,i)=>i%4===1&&n===255)).toBe(true)
  }finally{
    const geometries=new Set<Mesh['geometry']>(),materials=new Set<import('three').Material>()
    v.group.traverse(o=>{if(o instanceof InstancedMesh)o.dispose();if(o instanceof Mesh){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m)}})
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());v.texture.dispose()
  }
})
