import {expect,test} from 'vitest'
import {createPaving,stoneTextures} from './firstArt'
import {artAltitude} from './cathedralGrade'
import {dem} from './terrainModel'

test('paving styles are deterministic and the abstract study only changes colors',()=>{
  const a=stoneTextures(96),b=stoneTextures(96),c=stoneTextures(96,'study'),old=stoneTextures(96,'baseline')
  try{
    expect(a.map.image.data).toEqual(b.map.image.data)
    expect(a.bump.image.data).toEqual(c.bump.image.data)
    expect(a.map.image.data).not.toEqual(c.map.image.data)
    expect(a.map.image.data).not.toEqual(old.map.image.data)
    expect(a.map.channel).toBe(1)
    expect(a.bump.channel).toBe(1)
  }finally{for(const t of [a,b,c,old]){t.map.dispose();t.bump.dispose()}}
})
test('material comparison preserves exact mesh and mask and caches textures',()=>{
  const paving=createPaving(),{mesh}=paving
  try{
    const position=mesh.geometry.attributes.position
    const original=position.array.slice(),mask=mesh.material.alphaMap,map=mesh.material.map
    const originalCount=paving.textures.length
    paving.setStyle('baseline')
    expect(mesh.material.map).not.toBe(map)
    expect(mesh.material.alphaMap).toBe(mask)
    paving.setStyle('study')
    expect(mesh.userData.pavingStyle).toBe('study')
    expect(paving.textures.length).toBe(originalCount+4)
    paving.setStyle('detailed')
    expect(mesh.material.map).toBe(map)
    expect(position.array).toEqual(original)
    for(let i=0;i<position.count;i+=97)expect(position.getY(i)).toBeCloseTo(artAltitude(position.getX(i),position.getZ(i))!-dem.originAltitude+.045,4)
    paving.setStyle('baseline')
    expect(paving.textures.length).toBe(originalCount+4)
  }finally{mesh.geometry.dispose();mesh.material.dispose();paving.textures.forEach(t=>t.dispose())}
})
