import { expect,test } from 'vitest'
import { MeshStandardMaterial } from 'three'
import { mappedRoadSegments,roadCoverage,roadTile,createRoadSurfaces,surfaces,ROAD_OFFSET } from './roadSurfaces'
import { artAltitude } from './cathedralGrade'
import { dem } from './terrainModel'
import survey from './survey.json'

test('the eight pinned asphalt records retain their clipped OSM centrelines and provenance',()=>{
  const segments=mappedRoadSegments()
  expect([...new Set(segments.filter(r=>r.surface==='asphalt').map(r=>r.id))].sort()).toEqual([
    'way/131533521','way/170291185','way/231038212','way/299274222',
    'way/43719871','way/43719877','way/984542900','way/985673548'
  ].sort())
  expect(segments.some(r=>r.surface==='sett')).toBe(true)
  expect(segments.some(r=>r.surface==='paving_stones')).toBe(true)
  for(const r of segments){
    const original=survey.records.find(e=>e.id===r.id)!
    expect(r.surface).toBe(original.tags.surface)
    expect(r.width).toBeGreaterThan(0)
    expect(r.widthSource).toMatch(/OSM width|estimated/)
    for(const [x,z] of [r.a,r.b]){
      expect(x).toBeGreaterThanOrEqual(dem.bounds[0]-1e-8)
      expect(x).toBeLessThanOrEqual(dem.bounds[2]+1e-8)
      expect(z).toBeGreaterThanOrEqual(dem.bounds[1]-1e-8)
      expect(z).toBeLessThanOrEqual(dem.bounds[3]+1e-8)
      const distance=Math.min(...original.paths.flatMap(path=>path.slice(1).map((b,i)=>{
        const a=path[i],dx=b[0]-a[0],dz=b[1]-a[1]
        const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)))
        return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)
      })))
      expect(distance).toBeLessThan(1e-6)
    }
  }
})
test('exclusive masks cover known road centres, not the plaza or buildings',()=>{
  const size=512,labels=roadCoverage(size)
  const [minX,minZ,maxX,maxZ]=dem.bounds
  const at=(x:number,z:number)=>labels[Math.floor((z-minZ)/(maxZ-minZ)*size)*size+Math.floor((x-minX)/(maxX-minX)*size)]
  expect(at(43.0539,-50.974)).toBe(1)
  expect(at(-23.5459,-42.663)).toBe(2)
  expect(at(0,0)).toBe(0)
  expect(at(-19.8,-64)).toBe(0)
  expect(at(45.1963,-118.4813)).toBe(0)
  const counts=[0,0,0,0]
  for(const label of labels)counts[label]++
  expect(counts.every(n=>n>0)).toBe(true)
  expect(counts[0]).toBeGreaterThan(size*size*.75)
  expect(roadCoverage(size)).toEqual(labels)
})
test('roads share the corrected artistic terrain and distinct exclusive material masks',()=>{
  const {meshes,textures}=createRoadSurfaces(128)
  try{
    expect(meshes).toHaveLength(3)
    expect(new Set(meshes.map(m=>m.geometry)).size).toBe(1)
    const pos=meshes[0].geometry.attributes.position
    for(let i=0;i<pos.count;i++)expect(pos.getY(i)).toBeCloseTo(artAltitude(pos.getX(i),pos.getZ(i))!-dem.originAltitude+ROAD_OFFSET,4)
    const masks=meshes.map(m=>((m.material as MeshStandardMaterial).alphaMap!.image as {data:Uint8Array}).data)
    for(let i=1;i<masks[0].length;i+=4)expect(masks.filter(m=>m[i]===255).length).toBeLessThanOrEqual(1)
    expect(meshes.map(m=>m.userData.surface)).toEqual([...surfaces])
    expect(meshes.every(m=>(m.material as MeshStandardMaterial).alphaTest===.5)).toBe(true)
  }finally{
    meshes[0].geometry.dispose()
    meshes.forEach(m=>(m.material as MeshStandardMaterial).dispose())
    textures.forEach(t=>t.dispose())
  }
})
test('procedural road texture is deterministic and differs between materials',()=>{
  const a=roadTile('asphalt',32),b=roadTile('asphalt',32),c=roadTile('sett',32)
  try{
    expect(a.map.image.data).toEqual(b.map.image.data)
    expect(a.map.image.data).not.toEqual(c.map.image.data)
  }finally{for(const t of [a,b,c]){t.map.dispose();t.relief.dispose()}}
})
