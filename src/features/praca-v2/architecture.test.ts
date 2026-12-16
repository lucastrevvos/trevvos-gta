import { expect,test } from 'vitest'
import { Box3,Mesh,Vector3,type Material } from 'three'
import { createArchitecture,mappedBuildings,buildingSpec,CATHEDRAL,PALACE,facadeKind,facadeFront } from './architecture'
import { dem } from './terrainModel'
import { artAltitude as altitude } from './cathedralGrade'
import survey from './survey.json'

test('architecture preserves all fully supported building IDs and excludes partial footprints',()=>{
  const entries=mappedBuildings(),group=createArchitecture()
  try{
    expect(survey.records.filter(r=>r.category==='building')).toHaveLength(80)
    expect(entries).toHaveLength(43)
    expect(group.children).toHaveLength(43)
    expect(new Set(group.children.map(r=>r.name)).size).toBe(43)
    const [minX,minZ,maxX,maxZ]=dem.bounds
    for(const r of entries){
      const root=group.getObjectByName(r.id)!
      const spec=buildingSpec(r)
      expect(root.position.x).toBe(r.anchor[0])
      expect(root.position.z).toBe(r.anchor[1])
      expect(root.userData.footprint).toEqual(r.geometry)
      expect(root.userData.heightSource).toBe(spec.source)
      expect(root.children).toHaveLength(1)
      const mesh=root.children[0] as Mesh,p=mesh.geometry.attributes.position
      const bounds=new Box3().setFromObject(root),size=bounds.getSize(new Vector3())
      expect(size.y).toBeGreaterThan(0)
      expect(bounds.max.y-root.position.y).toBeCloseTo(spec.height,3)
      expect(p.count%3).toBe(0)
      for(const [x,z] of r.paths[0].slice(0,-1)){
        const y=altitude(x,z)!-dem.originAltitude
        let corner=false
        for(let i=0;i<p.count;i++){
          if(Math.hypot(p.getX(i)+r.anchor[0]-x,p.getZ(i)+r.anchor[1]-z)<1e-4&&Math.abs(p.getY(i)+root.position.y-y+.035)<1e-4){corner=true;break}
        }
        expect(corner).toBe(true)
      }
      expect(r.paths.flat().every(p=>p[0]>=minX&&p[0]<=maxX&&p[1]>=minZ&&p[1]<=maxZ)).toBe(true)
      expect(mesh.geometry.attributes.normal.count).toBe(p.count)
    }
    expect(buildingSpec(entries.find(r=>r.id===PALACE)!).height).toBe(10)
    expect(buildingSpec(entries.find(r=>r.id===CATHEDRAL)!).source).toContain('estimate')
    expect(new Set(group.children.map(o=>(o.children[0] as Mesh).material)).size).toBe(1)
  }finally{
    const mats=new Set<Material>()
    group.traverse(o=>{if(o instanceof Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m)}})
    mats.forEach(m=>m.dispose())
  }
})

test('tag-aware facade details keep original landmarks, footprint and roof height',()=>{
  const entries=mappedBuildings(),before=createArchitecture(false),after=createArchitecture(true)
  try{
    const commercial=entries.filter(r=>facadeKind(r)!=='context')
    expect(commercial).toHaveLength(23)
    expect(facadeKind(entries.find(r=>r.id==='way/138150585')!)).toBe('retail')
    expect(facadeKind(entries.find(r=>r.id==='way/518431489')!)).toBe('bank')
    expect(commercial.some(r=>facadeFront(r)>=0)).toBe(true)
    for(const r of entries){
      const a=before.getObjectByName(r.id)!,b=after.getObjectByName(r.id)!
      const A=(a.children[0] as Mesh).geometry,B=(b.children[0] as Mesh).geometry
      expect(a.position.toArray()).toEqual(b.position.toArray())
      expect(a.userData.footprint).toEqual(b.userData.footprint)
      expect(b.userData.frontEdge).toBeLessThan(r.paths[0].length-1)
      expect(new Box3().setFromObject(a).max.y).toBeCloseTo(new Box3().setFromObject(b).max.y,5)
      if(r.id===CATHEDRAL||r.id===PALACE)expect(A.attributes.position.array).toEqual(B.attributes.position.array)
      else expect(B.attributes.position.count).toBeGreaterThanOrEqual(A.attributes.position.count)
      const ba=new Box3().setFromObject(a),bb=new Box3().setFromObject(b)
      expect(bb.min.x).toBeGreaterThanOrEqual(ba.min.x-.10)
      expect(bb.max.x).toBeLessThanOrEqual(ba.max.x+.10)
      expect(bb.min.z).toBeGreaterThanOrEqual(ba.min.z-.10)
      expect(bb.max.z).toBeLessThanOrEqual(ba.max.z+.10)
    }
  }finally{
    const mats=new Set<Material>()
    for(const g of [before,after])g.traverse(o=>{if(o instanceof Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m)}})
    mats.forEach(m=>m.dispose())
  }
})
