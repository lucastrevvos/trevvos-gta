import {BoxGeometry,CylinderGeometry,Group,Mesh,MeshStandardMaterial} from 'three'
import {artAltitude} from './cathedralGrade'
import {urbanWalkAltitude} from './sidewalks'
import {dem} from './terrainModel'
import {validObject,type InventoryObject,type XY} from './editorModel'
import {mappedPavingSegments} from './firstArt'
import survey from './survey.json'

const ring=survey.records.find(r=>r.id===survey.plazaId)!.paths[0]
const paths=mappedPavingSegments()
const limits={bench:[.25,1.5,.6,3,.35,1.6],lamp:[.08,1.5,.08,1.5,1.5,12],bin:[.15,1.5,.15,1.5,.3,2]} as const
function inside([x,z]:XY,p:number[][]){
  let hit=false
  for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit}
  return hit
}
export function furnitureFootprint(o:InventoryObject):XY[]{
  const [x,z]=o.points[0],a=o.rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
  return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{
    const dx=u*o.length/2,dz=v*o.width/2
    return [x+dx*c-dz*s,z+dx*s+dz*c]
  })
}
function distance(p:XY,a:number[],b:number[]){
  const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)))
  return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz)
}
export function reviewFurniture(o:InventoryObject){
  const errors:string[]=[],warnings:string[]=[]
  if(!validObject(o)||!['bench','lamp','bin'].includes(o.category))return {eligible:false,errors:['Objeto inválido.'],warnings}
  if(o.status!=='observed')errors.push('Somente propostas declaradas observadas.')
  if(/google\s*(maps|earth)|street\s*view/i.test(o.source))errors.push('Fonte de terceiros sem autorização específica confirmada.')
  const l=limits[o.category as keyof typeof limits]
  if(o.width<l[0]||o.width>l[1]||o.length<l[2]||o.length>l[3]||o.height<l[4]||o.height>l[5])errors.push('Informe largura, comprimento e altura compatíveis com o objeto.')
  const p=o.points[0],foot=furnitureFootprint(o),radius=Math.hypot(o.width,o.length)/2
  if(![p,...foot].every(q=>inside(q,ring)&&artAltitude(...q)!==null))errors.push('Objeto ou sua base fora da praça.')
  const heights=[p,...foot].map(q=>urbanWalkAltitude(...q))
  if(heights.every(h=>h!==null)&&Math.max(...heights as number[])-Math.min(...heights as number[])>.12)warnings.push('Base desnivelada; conferir assentamento real.')
  if(survey.records.some(r=>r.type==='Polygon'&&['building','equipment','monument'].includes(r.category)&&([p,...foot].some(q=>inside(q,r.paths[0]))||r.paths[0].some(q=>inside(q as XY,foot)))))errors.push('Possível sobreposição com edificação ou equipamento.')
  if(paths.some(s=>distance(p,s.a,s.b)<s.width/2+radius))warnings.push('Próximo a caminho OSM; verificar passagem livre.')
  if(survey.records.some(r=>['tree','monument'].includes(r.category)&&r.type==='Point'&&Math.hypot(p[0]-r.anchor[0],p[1]-r.anchor[1])<radius+(r.id==='node/5711754286'?5:1)))warnings.push('Próximo a árvore ou monumento cadastrado.')
  if(o.uncertainty>2)warnings.push('Incerteza superior a 2 m.')
  return {eligible:!errors.length,errors,warnings}
}
export function createFurniturePreview(o:InventoryObject){
  if(!reviewFurniture(o).eligible)throw Error('Proposta de mobiliário inelegível')
  const [x,z]=o.points[0],root=new Group(),model=new Group()
  root.name=o.id;root.position.set(x,urbanWalkAltitude(x,z)!-dem.originAltitude,z)
  root.rotation.y=-o.rotation*Math.PI/180
  root.userData={previewOnly:true,source:o.source,date:o.date,uncertainty:o.uncertainty,appearance:'original stylized model; not a verified replica'}
  root.add(model);model.scale.set(o.length,o.height,o.width)
  const metal=new MeshStandardMaterial({color:'#344e40',roughness:.72,metalness:.3})
  const wood=new MeshStandardMaterial({color:'#936747',roughness:.87})
  const glass=new MeshStandardMaterial({color:'#e3d5b1',roughness:.35})
  const stone=new MeshStandardMaterial({color:'#a4a198',roughness:.95})
  const box=(w:number,h:number,d:number,x:number,y:number,z:number,m:MeshStandardMaterial)=>{
    const mesh=new Mesh(new BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;model.add(mesh)
  }
  const cylinder=(top:number,bottom:number,h:number,y:number,m:MeshStandardMaterial)=>{
    const mesh=new Mesh(new CylinderGeometry(top,bottom,h,16),m);mesh.position.y=y;mesh.castShadow=mesh.receiveShadow=true;model.add(mesh)
  }
  if(o.category==='bench'){
    for(const x of [-.39,.39]){
      box(.10,.42,.12,x,.21,-.32,metal);box(.10,.42,.12,x,.21,.32,metal)
      box(.10,.56,.09,x,.70,.40,metal);box(.10,.08,.84,x,.43,0,metal)
    }
    for(let i=0;i<5;i++)box(1,.055,.17,0,.48,-.34+i*.17,wood)
    for(let i=0;i<3;i++)box(1,.115,.09,0,.66+i*.13,.40,wood)
    box(.10,.08,.72,-.39,.63,0,metal);box(.10,.08,.72,.39,.63,0,metal)
  }else if(o.category==='lamp'){
    cylinder(.43,.50,.055,.0275,stone);cylinder(.26,.34,.09,.10,metal)
    cylinder(.07,.12,.64,.465,metal);cylinder(.25,.11,.045,.81,metal)
    cylinder(.33,.22,.145,.905,glass);cylinder(0,.40,.05,.975,metal)
  }else{
    cylinder(.48,.48,.06,.03,stone);cylinder(.42,.37,.75,.435,metal)
    for(let i=0;i<12;i++){const a=i*Math.PI/6;box(.055,.69,.055,.42*Math.cos(a),.435,.42*Math.sin(a),wood)}
    cylinder(.49,.49,.055,.83,metal)
    box(.85,.115,.5,0,.9425,.12,metal)
    box(.68,.09,.13,0,.885,-.30,metal)
  }
  if(o.category==='bench'){glass.dispose();stone.dispose()}else if(o.category==='lamp'){wood.dispose()}else{glass.dispose()}
  return root
}
