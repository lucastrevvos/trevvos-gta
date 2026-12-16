import {ConeGeometry,CylinderGeometry,Group,IcosahedronGeometry,InstancedMesh,Mesh,MeshStandardMaterial,Object3D,Color,Vector3,Quaternion} from 'three'
import {artAltitude} from './cathedralGrade'
import {dem} from './terrainModel'
import {validObject,type InventoryObject,type XY} from './editorModel'
import survey from './survey.json'

const plaza=survey.records.find(r=>r.id===survey.plazaId)!.paths[0]
function inside([x,z]:XY,ring:number[][]){
  let hit=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j]
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit
  }
  return hit
}
export function reviewTree(o:InventoryObject){
  const errors:string[]=[],warnings:string[]=[]
  if(!validObject(o)||!['tree','palm'].includes(o.category))return {eligible:false,errors:['Objeto inválido.'],warnings}
  if(o.status!=='observed')errors.push('Somente posições declaradas observadas; estimativas não entram na inspeção.')
  if(/google\s*(maps|earth)|street\s*view/i.test(o.source))errors.push('Fonte de terceiros sem autorização específica confirmada.')
  if(!inside(o.points[0],plaza))errors.push('Posição fora da praça.')
  if(o.height<1||o.height>40||o.width<.5||o.width>35)errors.push('Informe altura e diâmetro de copa (1–40 m e 0,5–35 m).')
  if(artAltitude(...o.points[0])===null)errors.push('Fora da malha de terreno.')
  const [x,z]=o.points[0]
  if(survey.records.some(r=>r.category==='tree'&&Math.hypot(x-r.anchor[0],z-r.anchor[1])<Math.max(1,o.uncertainty)))warnings.push('Possível duplicidade com árvore OSM; conferir antes de selecionar.')
  if(survey.records.some(r=>r.type==='Polygon'&&['building','equipment','monument'].includes(r.category)&&inside([x,z],r.paths[0])))errors.push('Tronco dentro de edificação ou equipamento mapeado.')
  if(o.uncertainty>2)warnings.push('Incerteza superior a 2 m.')
  return {eligible:!errors.length,errors,warnings}
}
export function createTreePreview(o:InventoryObject){
  if(!reviewTree(o).eligible)throw Error('Proposta arbórea inelegível')
  const root=new Group(),[x,z]=o.points[0],h=o.height,r=o.width/2,palm=o.category==='palm'
  root.name=o.id;root.position.set(x,artAltitude(x,z)!-dem.originAltitude,z)
  root.userData={previewOnly:true,source:o.source,date:o.date,uncertainty:o.uncertainty,appearance:'stylized; trunk diameter and species not measured'}
  const bark=new MeshStandardMaterial({color:'#77604a',roughness:.98})
  const trunkHeight=h*(palm?.82:.7),trunkRadius=Math.min(.42,Math.max(.055,h*.023))
  const trunk=new Mesh(new CylinderGeometry(trunkRadius*.48,trunkRadius,trunkHeight,10),bark)
  trunk.position.y=trunkHeight/2;trunk.castShadow=trunk.receiveShadow=true;root.add(trunk)
  const material=new MeshStandardMaterial({color:'#ffffff',roughness:1,flatShading:true})
  const count=palm?13:25,mesh=new InstancedMesh(palm?new ConeGeometry(1,1,5):new IcosahedronGeometry(1,2),material,count)
  const temp=new Object3D(),axis=new Vector3(0,1,0),colors=['#345b35','#527845','#78954e','#466b37'].map(c=>new Color(c))
  for(let i=0;i<count;i++){
    const a=i*2.399963
    if(palm){
      const start=new Vector3(0,trunkHeight,0),end=new Vector3(Math.cos(a)*r,h*(.88+(i%3)*.06),Math.sin(a)*r)
      const d=end.clone().sub(start);temp.position.copy(start).addScaledVector(d,.5)
      temp.quaternion.copy(new Quaternion().setFromUnitVectors(axis,d.clone().normalize()))
      temp.scale.set(r*.16,d.length(),r*.075)
    }else{
      const y=1-2*(i+.5)/count,rr=Math.sqrt(1-y*y)
      temp.position.set(Math.cos(a)*rr*r*.62,h*.77+y*h*.13,Math.sin(a)*rr*r*.62)
      temp.rotation.set(0,a,0);temp.scale.set(r*.38,h*.10,r*.38)
    }
    temp.updateMatrix();mesh.setMatrixAt(i,temp.matrix);mesh.setColorAt(i,colors[i%colors.length])
  }
  mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
  mesh.computeBoundingSphere();mesh.castShadow=mesh.receiveShadow=true;root.add(mesh)
  return root
}
