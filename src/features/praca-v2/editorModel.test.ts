import {expect,test} from 'vitest'
import {emptyInventory,fitAffine,transformPixel,parseInventory,validObject,type ControlPoint,type InventoryObject,type XY} from './editorModel'

test('affine fit recovers rotation, scale, shear and translation in metric coordinates',()=>{
  const matrix:[number,number,number,number,number,number]=[.14,-.03,.015,.12,-30,-50]
  const points:ControlPoint[]=[[0,0],[400,0],[0,350],[400,350],[200,170]].map(p=>({pixel:p as XY,world:transformPixel(matrix,p as XY)}))
  const fit=fitAffine(points)!
  expect(fit.rms).toBeLessThan(1e-8)
  fit.matrix.forEach((v,i)=>expect(v).toBeCloseTo(matrix[i],9))
  expect(transformPixel(fit.matrix,[100,200])[0]).toBeCloseTo(-13,8)
  expect(fitAffine(points.slice(0,2))).toBeNull()
  expect(fitAffine([0,1,2].map(v=>({pixel:[v,v],world:[v,v]})))).toBeNull()
})
test('overdetermined calibration reports nonzero residual for imperfect control points',()=>{
  const points:ControlPoint[]=[{pixel:[0,0],world:[0,0]},{pixel:[100,0],world:[20,0]},{pixel:[0,100],world:[0,20]},{pixel:[100,100],world:[21,20]}]
  const fit=fitAffine(points)!
  expect(fit.rms).toBeGreaterThan(.1)
  expect(fit.maxError).toBeGreaterThanOrEqual(fit.rms)
})
const tree:InventoryObject={id:'test-tree',category:'tree',name:'Árvore de teste',points:[[0,0]],width:4,height:8,length:0,rotation:0,source:'Foto própria de teste',date:'2026-12-16',uncertainty:1,status:'pending',notes:'fixture'}
test('inventory round trips without reference imagery or modifications to the base',()=>{
  const inv=emptyInventory();inv.objects=[tree]
  expect(parseInventory(JSON.stringify(inv))).toEqual(inv)
  expect(()=>parseInventory(JSON.stringify({...inv,origin:[0,0]}))).toThrow()
  expect(()=>parseInventory(JSON.stringify({...inv,objects:[tree,tree]}))).toThrow()
  expect(()=>parseInventory(JSON.stringify({...inv,objects:[{...tree,points:[[999,999]]}]}))).toThrow()
  expect(validObject({...tree,category:'garden',points:[[0,0],[1,1],[2,2]]})).toBe(false)
  expect(validObject({...tree,category:'garden',points:[[0,0],[1,0],[1,1]]})).toBe(true)
  expect(validObject({...tree,source:''})).toBe(false)
  expect(validObject({...tree,date:'2026-02-30'})).toBe(false)
  expect(validObject({...tree,width:-1})).toBe(false)
})
