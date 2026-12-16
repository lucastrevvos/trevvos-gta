import { expect,test } from 'vitest'
import { BoxGeometry,Color,Group,InstancedMesh,Matrix4,MeshBasicMaterial } from 'three'
import { prepareFoliageDetail } from './explorationQuality'

test('low foliage samples the entire original population, preserving transforms and colors',()=>{
  const g=new Group(),geometry=new BoxGeometry(),material=new MeshBasicMaterial()
  const mesh=new InstancedMesh(geometry,material,16)
  g.add(mesh)
  const m=new Matrix4(),c=new Color()
  try{
    for(let i=0;i<16;i++){
      mesh.setMatrixAt(i,m.makeTranslation(i,0,0))
      mesh.setColorAt(i,c.setRGB(i/16,.5,.25))
    }
    const quality=prepareFoliageDetail(g)
    quality('low')
    expect(mesh.count).toBe(4)
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m);mesh.getColorAt(i,c)
      expect(m.elements[12]).toBe(i*4)
      expect(c.r).toBeCloseTo(i*4/16)
    }
    quality('balanced')
    expect(mesh.count).toBe(16)
    const positions:number[]=[]
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m);mesh.getColorAt(i,c)
      positions.push(m.elements[12])
      expect(c.r).toBeCloseTo(m.elements[12]/16)
    }
    expect(positions.sort((a,b)=>a-b)).toEqual(Array.from({length:16},(_,i)=>i))
  }finally{mesh.dispose();geometry.dispose();material.dispose()}
})
