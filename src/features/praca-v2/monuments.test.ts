import { expect,test } from 'vitest'
import { Box3, InstancedMesh, Mesh, Vector3, type Material } from 'three'
import { dem } from './terrainModel'
import { artAltitude as altitude } from './cathedralGrade'
import { createMonuments,mappedMonuments,memorialGeometry } from './monuments'

test('all six monuments preserve mapped identity, location and DEM support',()=>{
  const group=createMonuments()
  try{
    expect(group.children).toHaveLength(6)
    expect(mappedMonuments().filter(r=>r.inside)).toHaveLength(5)
    for(const r of mappedMonuments()){
      const root=group.getObjectByName(r.id)!
      expect(root).toBeDefined()
      expect([root.position.x,root.position.z]).toEqual(r.anchor)
      expect(root.position.y).toBeCloseTo(altitude(r.anchor[0],r.anchor[1])!-dem.originAltitude,8)
      expect(root.userData.dimensionsSource).toContain('estimates')
      const bounds=new Box3().setFromObject(root)
      const size=bounds.getSize(new Vector3())
      expect(size.y).toBeGreaterThan(1.5)
      expect(size.y).toBeLessThan(7)
      expect(size.x).toBeLessThan(6)
      expect(bounds.min.y).toBeLessThanOrEqual(root.position.y+.15)
    }
  }finally{
    const geometries=new Set<Mesh['geometry']>(),materials=new Set<Material>()
    group.traverse(o=>{if(o instanceof InstancedMesh)o.dispose();if(o instanceof Mesh){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m)}})
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose())
  }
})
test('memorial starts at every original footprint corner and stays within its convex ring',()=>{
  const entry=mappedMonuments().find(r=>r.id==='way/673893583')!
  const {geometry}=memorialGeometry(entry)
  try{
    const p=geometry.attributes.position,ring=entry.paths[0].slice(0,-1)
    const [cx,cz]=entry.anchor
    for(const [x,z] of ring){
      let found=false
      for(let i=0;i<p.count;i++){
        if(Math.hypot(p.getX(i)-(x-cx),p.getZ(i)-(z-cz))<1e-5){
          found=true
          expect(p.getY(i)).toBeGreaterThanOrEqual(altitude(x,z)!-altitude(cx,cz)!-.026)
        }
      }
      expect(found).toBe(true)
    }
    for(let i=0;i<p.count;i++){
      const x=p.getX(i)+cx,z=p.getZ(i)+cz
      const cross=ring.map(([ax,az],j)=>{const [bx,bz]=ring[(j+1)%ring.length];return (bx-ax)*(z-az)-(bz-az)*(x-ax)})
      expect(cross.every(n=>n>=-1e-5)||cross.every(n=>n<=1e-5)).toBe(true)
    }
  }finally{geometry.dispose()}
})
