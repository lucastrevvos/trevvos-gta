import { expect,test } from 'vitest'
import { artAltitude,buildArtTerrain,cathedralFloor,centralStair,createCathedralSteps,treads,walkAltitude,palaceFloor,palaceEntrance } from './cathedralGrade'
import { altitude,dem } from './terrainModel'
import survey from './survey.json'
import { Box3,Mesh,Vector3 } from 'three'

test('local grade removes the oversized foundation without changing the technical DEM',()=>{
  const church=survey.records.find(r=>r.id==='way/131337293')!
  const [a,b]=church.paths[0],x=(a[0]+b[0])/2,z=(a[1]+b[1])/2
  expect(cathedralFloor-altitude(x,z)!).toBeCloseTo(.08,6)
  expect(altitude(...(church.anchor as [number,number]))!-artAltitude(...(church.anchor as [number,number]))!).toBeGreaterThan(5)
  for(const [x,z] of church.paths[0]){
    expect(artAltitude(x,z)!).toBeLessThanOrEqual(cathedralFloor+.001)
  }
  expect(artAltitude(0,0)).toBeCloseTo(altitude(0,0)!,9)
  expect(artAltitude(dem.bounds[0]-1,0)).toBeNull()
  const g=buildArtTerrain()
  try{
    const p=g.attributes.position
    for(let i=0;i<p.count;i++)expect(p.getY(i)+dem.originAltitude).toBeCloseTo(artAltitude(p.getX(i),p.getZ(i))!,4)
  }finally{g.dispose()}
})
test('central mapped stairs use the same tread heights for rendering and collision support',()=>{
  const {upper,lower,width,length,count}=centralStair
  expect(centralStair.id).toBe('way/670006862')
  expect(width).toBe(2)
  const group=createCathedralSteps()
  try{
    expect(group.children).toHaveLength(count)
    for(let i=0;i<count;i++){
      const t=(i+.5)/count,x=lower[0]+(upper[0]-lower[0])*t,z=lower[1]+(upper[1]-lower[1])*t
      expect(walkAltitude(x,z)).toBeCloseTo(treads[i].top,6)
      const mesh=group.children[i] as Mesh
      expect(new Box3().setFromObject(mesh).max.y+dem.originAltitude).toBeCloseTo(treads[i].top,5)
      expect(new Box3().setFromObject(mesh).getSize(new Vector3()).y).toBeGreaterThan(0)
      if(i)expect(treads[i].top-treads[i-1].top).toBeLessThan(.22)
    }
    expect(length).toBeGreaterThan(5)
    expect(treads[0].top-artAltitude(lower[0],lower[1])!).toBeLessThan(.22)
    expect(cathedralFloor-treads[count-1].top).toBeLessThan(.22)
  }finally{
    group.traverse(o=>{if(o instanceof Mesh){o.geometry.dispose();(o.material as import('three').Material).dispose()}})
  }
})

test('palace platform meets the mapped footprint and external approach without changing source DEM',()=>{
  const palace=survey.records.find(r=>r.id==='way/150819853')!
  const {x,z,nx,nz}=palaceEntrance
  expect(palaceFloor-altitude(x,z)!).toBeCloseTo(.08,6)
  for(const [x,z] of palace.paths[0]){
    expect(palaceFloor-artAltitude(x,z)!).toBeCloseTo(.08,5)
  }
  expect(walkAltitude(x+nx*.5,z+nz*.5)).toBeCloseTo(palaceFloor-.08,5)
  expect(artAltitude(x+nx*12,z+nz*12)).toBeCloseTo(altitude(x+nx*12,z+nz*12)!,8)
  for(let d=0;d<10;d+=.1){
    const h=walkAltitude(x+nx*d,z+nz*d)!
    const next=walkAltitude(x+nx*(d+.1),z+nz*(d+.1))!
    expect(Math.abs(next-h)/.1).toBeLessThan(Math.tan(40*Math.PI/180))
  }
})
