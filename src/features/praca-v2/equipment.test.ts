import { expect,test } from 'vitest'
import { Box3,Mesh,Vector3,type Material } from 'three'
import { createEquipment,mappedEquipment,equipmentFrame } from './equipment'
import { altitude,dem } from './terrainModel'

test('three equipment roots retain original footprints and elevations',()=>{
  const group=createEquipment()
  try{
    expect(group.children).toHaveLength(3)
    for(const r of mappedEquipment()){
      const root=group.getObjectByName(r.id)!
      expect(root.position.toArray()).toEqual([r.anchor[0],altitude(r.anchor[0],r.anchor[1])!-dem.originAltitude,r.anchor[1]])
      expect(root.userData.footprint).toEqual(r.geometry)
      expect(root.userData.orientationSource).toBe('not surveyed')
      const ring=r.paths[0].slice(0,-1)
      const {base,spec}=equipmentFrame(r)
      const bounds=new Box3().setFromObject(root),size=bounds.getSize(new Vector3())
      expect(bounds.max.y-root.position.y).toBeCloseTo(base+spec.height,1)
      expect(size.x).toBeLessThan(16)
      expect(size.y).toBeLessThan(12)
      const seen=new Set<number>()
      root.traverse(o=>{
        if(!(o instanceof Mesh))return
        const p=o.geometry.attributes.position
        for(let i=0;i<p.count;i++){
          const x=p.getX(i)+r.anchor[0],z=p.getZ(i)+r.anchor[1]
          const cross=ring.map(([ax,az],j)=>{const [bx,bz]=ring[(j+1)%ring.length];return (bx-ax)*(z-az)-(bz-az)*(x-ax)})
          expect(cross.every(n=>n>=-1e-4)||cross.every(n=>n<=1e-4)).toBe(true)
          ring.forEach(([cx,cz],j)=>{if(Math.hypot(x-cx,z-cz)<1e-5)seen.add(j)})
        }
      })
      expect(seen.size).toBe(4)
    }
  }finally{
    const mats=new Set<Material>()
    group.traverse(o=>{if(o instanceof Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m)}})
    mats.forEach(m=>m.dispose())
  }
})
