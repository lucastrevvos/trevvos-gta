import { expect,test } from 'vitest'
import { MeshStandardMaterial } from 'three'
import { sidewalkCoverage,mappedCrossings,sidewalkRise,urbanWalkAltitude,createSidewalks,CURB_HEIGHT,CROSSING_HEIGHT } from './sidewalks'
import { roadCoverage,ROAD_MASK_SIZE } from './roadSurfaces'
import { artAltitude,walkAltitude,centralStair,palaceEntrance } from './cathedralGrade'
import { dem } from './terrainModel'
import survey from './survey.json'

test('estimated sidewalks exclude the road and protected landmarks; crossings have mapped provenance',()=>{
  const size=512,labels=sidewalkCoverage(size),roads=roadCoverage(size)
  const [minX,minZ,maxX,maxZ]=dem.bounds
  const at=(x:number,z:number)=>labels[Math.floor((z-minZ)/(maxZ-minZ)*size)*size+Math.floor((x-minX)/(maxX-minX)*size)]
  const counts=[0,0,0]
  let overlaps=0
  for(let i=0;i<labels.length;i++){counts[labels[i]]++;if(labels[i]&&roads[i])overlaps++}
  expect(overlaps).toBe(0)
  expect(counts[1]).toBeGreaterThan(0)
  expect(counts[2]).toBeGreaterThan(0)
  expect(at(0,0)).toBe(0)
  expect(at(45.1963,-118.4813)).toBe(0)
  expect(at(-39.184,-67.8286)).toBe(0)
  const crossings=mappedCrossings()
  expect(crossings.length).toBeGreaterThan(0)
  expect(crossings.some(p=>p.id==='node/6310932169')).toBe(true)
  for(const p of crossings){
    const r=survey.records.find(r=>r.id===p.id)!
    expect(r.tags.highway).toBe('crossing')
    expect([p.x,p.z]).toEqual(r.anchor)
  }
})
test('physical rise uses the same pixel classes, remains stepable and preserves landmark access',()=>{
  const size=ROAD_MASK_SIZE,labels=sidewalkCoverage(size),[minX,minZ,maxX,maxZ]=dem.bounds
  expect(CURB_HEIGHT).toBeLessThan(.22)
  expect(CROSSING_HEIGHT).toBeLessThan(CURB_HEIGHT)
  for(const label of [1,2]){
    const i=labels.indexOf(label)
    expect(i).toBeGreaterThanOrEqual(0)
    const x=minX+(i%size+.5)*(maxX-minX)/size,z=minZ+(Math.floor(i/size)+.5)*(maxZ-minZ)/size
    expect(sidewalkRise(x,z)).toBe(label===1?CURB_HEIGHT:CROSSING_HEIGHT)
    expect(urbanWalkAltitude(x,z)).toBeCloseTo(walkAltitude(x,z)!+sidewalkRise(x,z),8)
  }
  const [x,z]=centralStair.lower
  expect(urbanWalkAltitude(x,z)).toBe(walkAltitude(x,z))
  const p=palaceEntrance
  expect(sidewalkRise(p.x+p.nx*6,p.z+p.nz*6)).toBe(0)
  expect(urbanWalkAltitude(minX-1,0)).toBeNull()
})
test('sidewalk top meshes follow the art terrain and curb side geometry is nonempty',()=>{
  const {meshes,textures}=createSidewalks(512)
  try{
    expect(meshes).toHaveLength(3)
    for(let j=0;j<2;j++){
      const pos=meshes[j].geometry.attributes.position
      for(let i=0;i<pos.count;i+=17)expect(pos.getY(i)).toBeCloseTo(artAltitude(pos.getX(i),pos.getZ(i))!-dem.originAltitude+(j===0?CURB_HEIGHT:CROSSING_HEIGHT),4)
      expect((meshes[j].material as MeshStandardMaterial).alphaTest).toBe(.5)
    }
    const p=meshes[2].geometry.attributes.position
    expect(p.count).toBeGreaterThan(0)
    expect(p.count%6).toBe(0)
    for(let i=0;i<p.count;i+=17)expect(Number.isFinite(p.getY(i))).toBe(true)
  }finally{for(const m of meshes){m.geometry.dispose();(m.material as MeshStandardMaterial).dispose()}textures.forEach(t=>t.dispose())}
})
