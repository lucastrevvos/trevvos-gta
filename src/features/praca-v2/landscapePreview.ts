import {BoxGeometry,BufferGeometry,DoubleSide,Float32BufferAttribute,Group,InstancedMesh,Mesh,MeshStandardMaterial,Object3D,Quaternion,ShapeUtils,Vector2,Vector3} from 'three'
import {artAltitude} from './cathedralGrade'
import {dem} from './terrainModel'
import {mappedPavingSegments} from './firstArt'
import {validObject,type InventoryObject,type XY} from './editorModel'
import {reviewTree,createTreePreview} from './treePreview'
import {reviewFurniture,createFurniturePreview} from './furniturePreview'
import survey from './survey.json'

const plaza=survey.records.find(r=>r.id===survey.plazaId)!.paths[0].slice(0,-1) as XY[]
const EPS=1e-7
const dist=(a:XY,b:XY)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const cross=(a:XY,b:XY,c:XY)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
const on=(p:XY,a:XY,b:XY)=>Math.abs(cross(a,b,p))<EPS&&p[0]>=Math.min(a[0],b[0])-EPS&&p[0]<=Math.max(a[0],b[0])+EPS&&p[1]>=Math.min(a[1],b[1])-EPS&&p[1]<=Math.max(a[1],b[1])+EPS
function intersects(a:XY,b:XY,c:XY,d:XY){
  const x=cross(a,b,c),y=cross(a,b,d),u=cross(c,d,a),v=cross(c,d,b)
  return (x*y<0&&u*v<0)||on(a,c,d)||on(b,c,d)||on(c,a,b)||on(d,a,b)
}
function edges(points:XY[],closed:boolean):[XY,XY][]{
  return points.slice(0,closed?points.length:points.length-1).map((p,i)=>[p,points[(i+1)%points.length]])
}
function inside(p:XY,ring:XY[]){
  if(edges(ring,true).some(([a,b])=>on(p,a,b)))return false
  let hit=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j]
    if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit
  }
  return hit
}
const pathSegments=mappedPavingSegments()
const obstacles=survey.records.filter(r=>r.type==='Polygon'&&['building','equipment','monument'].includes(r.category))
const pointObstacles=survey.records.filter(r=>r.type==='Point'&&['tree','monument'].includes(r.category))
function pointSegment(p:XY,a:XY,b:XY){
  const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)))
  return dist(p,[a[0]+dx*t,a[1]+dz*t])
}
function segmentDistance(a:XY,b:XY,c:XY,d:XY){
  return intersects(a,b,c,d)?0:Math.min(pointSegment(a,c,d),pointSegment(b,c,d),pointSegment(c,a,b),pointSegment(d,a,b))
}
export type LandscapeReview={eligible:boolean;errors:string[];warnings:string[]}
export function reviewLandscape(o:InventoryObject):LandscapeReview{
  if(o.category==='tree'||o.category==='palm')return reviewTree(o)
  if(['bench','lamp','bin'].includes(o.category))return reviewFurniture(o)
  const errors:string[]=[],warnings:string[]=[]
  const garden=o.category==='garden'
  if(!validObject(o)||(!garden&&o.category!=='fence'))return {eligible:false,errors:['Geometria ou categoria inválida.'],warnings}
  if(o.status!=='observed')errors.push('Somente propostas observadas entram nesta inspeção.')
  if(o.points.length>200)errors.push('Máximo de 200 vértices por objeto.')
  if(o.uncertainty>5)warnings.push('Incerteza declarada superior a 5 m.')
  if(!garden&&(o.height<.1||o.height>3))errors.push('Informe altura de grade entre 0,1 e 3 m.')
  const lines=edges(o.points,garden)
  if(o.points.some(p=>!inside(p,plaza))||lines.some(([a,b])=>edges(plaza,true).some(([c,d])=>intersects(a,b,c,d))))errors.push('O objeto deve permanecer dentro do limite OSM da praça.')
  for(let i=0;i<lines.length;i++){
    if(dist(...lines[i])<.05)errors.push('Segmento inferior a 5 cm.')
    for(let j=i+2;j<lines.length;j++){
      if(garden&&i===0&&j===lines.length-1)continue
      if(intersects(...lines[i],...lines[j]))errors.push('Geometria se cruza.')
    }
  }
  const length=lines.reduce((s,[a,b])=>s+dist(a,b),0)
  if(length>350)errors.push('Perímetro/comprimento superior a 350 m.')
  if(pathSegments.some(s=>{
    const a=s.a as XY,b=s.b as XY
    return lines.some(([c,d])=>segmentDistance(a,b,c,d)<s.width/2)||(garden&&(inside(a,o.points)||inside(b,o.points)))
  }))warnings.push('Possível conflito com caminho OSM (largura pode ser estimada).')
  if(obstacles.some(r=>{
    const ring=r.paths[0].slice(0,-1) as XY[]
    return o.points.some(p=>inside(p,ring))||lines.some(([a,b])=>edges(ring,true).some(([c,d])=>intersects(a,b,c,d)))||(garden&&ring.some(p=>inside(p,o.points)))
  }))warnings.push('Possível conflito com edifício, equipamento ou monumento mapeado.')
  if(pointObstacles.some(r=>{
    const p=r.anchor as XY
    return (garden&&inside(p,o.points))||lines.some(([a,b])=>pointSegment(p,a,b)<(r.id==='node/5711754286'?5:1))
  }))warnings.push('Árvore ou monumento mapeado na área ou junto ao contorno; conferir in loco.')
  return {eligible:!errors.length,errors:[...new Set(errors)],warnings}
}
const elevation=(p:XY)=>artAltitude(...p)!-dem.originAltitude
export const GARDEN_OFFSET=.065
function gardenGeometry(o:InventoryObject){
  const points=o.points.map(p=>new Vector2(...p)),triangles=ShapeUtils.triangulateShape(points,[])
  const positions:number[]=[]
  const maxDepth=Math.max(0,Math.min(7,Math.floor(Math.log(16000/Math.max(1,triangles.length))/Math.log(4))))
  // Subdivide long triangle edges before sampling artistic terrain. This
  // approximates terrain draping; it is not a measured curb profile.
  const mid=(a:XY,b:XY):XY=>[(a[0]+b[0])/2,(a[1]+b[1])/2]
  function triangle(a:XY,b:XY,c:XY,depth=0){
    if(Math.max(dist(a,b),dist(b,c),dist(c,a))<=1.5||depth>=maxDepth){
      for(const p of [a,b,c])positions.push(p[0],elevation(p)+GARDEN_OFFSET,p[1])
      return
    }
    const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a)
    triangle(a,ab,ca,depth+1);triangle(ab,b,bc,depth+1);triangle(ca,bc,c,depth+1);triangle(ab,bc,ca,depth+1)
  }
  for(const [a,b,c] of triangles)triangle(o.points[a],o.points[b],o.points[c])
  const g=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(positions,3))
  g.computeVertexNormals();return g
}
function fenceModel(o:InventoryObject){
  const group=new Group(),samples:XY[]=[o.points[0]]
  for(const [a,b] of edges(o.points,false)){
    const count=Math.ceil(dist(a,b)/.8)
    for(let i=1;i<=count;i++)samples.push([a[0]+(b[0]-a[0])*i/count,a[1]+(b[1]-a[1])*i/count])
  }
  const material=new MeshStandardMaterial({color:'#385c43',roughness:.75,metalness:.22})
  const bars=new InstancedMesh(new BoxGeometry(1,1,1),material,samples.length+(samples.length-1)*2)
  const temp=new Object3D(),axis=new Vector3(0,1,0)
  let index=0
  function beam(a:Vector3,b:Vector3,w:number){
    const d=b.clone().sub(a)
    temp.position.copy(a).add(b).multiplyScalar(.5)
    temp.quaternion.copy(new Quaternion().setFromUnitVectors(axis,d.clone().normalize()))
    temp.scale.set(w,d.length(),w);temp.updateMatrix();bars.setMatrixAt(index++,temp.matrix)
  }
  for(const p of samples){
    const h=elevation(p)
    beam(new Vector3(p[0],h,p[1]),new Vector3(p[0],h+o.height,p[1]),.045)
  }
  for(const [a,b] of edges(samples,false))for(const f of [.22,.86]){
    beam(new Vector3(a[0],elevation(a)+o.height*f,a[1]),new Vector3(b[0],elevation(b)+o.height*f,b[1]),.035)
  }
  bars.instanceMatrix.needsUpdate=true;bars.computeBoundingSphere();bars.castShadow=bars.receiveShadow=true;group.add(bars);return group
}
export function createLandscapePreview(objects:InventoryObject[]){
  const group=new Group();group.name='V2.18.3 / propostas locais — sem colisão'
  // Keep review workload bounded. No automatic import into playable scene.
  for(const o of objects.slice(0,40)){
    if(!reviewLandscape(o).eligible)continue
    const item=o.category==='garden'?new Mesh(gardenGeometry(o),new MeshStandardMaterial({color:'#758b4e',roughness:1,side:DoubleSide})):o.category==='fence'?fenceModel(o):o.category==='tree'||o.category==='palm'?createTreePreview(o):createFurniturePreview(o)
    item.name=o.id;item.userData={...item.userData,source:o.source,date:o.date,uncertainty:o.uncertainty,previewOnly:true}
    if(item instanceof Mesh)item.receiveShadow=true
    group.add(item)
  }
  return group
}
