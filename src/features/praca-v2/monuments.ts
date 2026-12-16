import {
  BoxGeometry, Color, CylinderGeometry, Group, InstancedMesh, Mesh,
  MeshStandardMaterial, Object3D, SphereGeometry, Vector3,
  BufferGeometry, Float32BufferAttribute, type Material
} from 'three'
import { dem } from './terrainModel'
import { artAltitude as altitude } from './cathedralGrade'
import survey from './survey.json'

export const mappedMonuments=()=>survey.records.filter(r=>r.category==='monument')
type Entry=ReturnType<typeof mappedMonuments>[number]
type Part={x:number;y:number;z:number;sx:number;sy:number;sz:number;rx?:number;rz?:number}

function batch(name:string,geometry:BufferGeometry,material:Material,parts:Part[]){
  const mesh=new InstancedMesh(geometry,material,parts.length)
  mesh.name=name
  const temp=new Object3D()
  for(const [i,p] of parts.entries()){
    temp.position.set(p.x,p.y,p.z)
    temp.rotation.set(p.rx??0,0,p.rz??0)
    temp.scale.set(p.sx,p.sy,p.sz)
    temp.updateMatrix()
    mesh.setMatrixAt(i,temp.matrix)
  }
  mesh.instanceMatrix.needsUpdate=true
  mesh.computeBoundingSphere()
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
}
const box=(x:number,y:number,z:number,sx:number,sy:number,sz:number):Part=>({x,y,z,sx,sy,sz})

// A monument's base uses the surveyed ring, not an axis-aligned replacement.
// The bottom follows the current DEM while the top remains level.
export function memorialGeometry(entry:Entry){
  const [cx,cz]=entry.anchor
  const ring=entry.paths[0].slice(0,-1).map(([x,z])=>[x-cx,z-cz])
  if(ring.length!==4)throw Error('Expected the four surveyed corners of the memorial')
  const ground=altitude(cx,cz)
  if(ground===null)throw Error('Memorial anchor outside DEM')
  const floor=ring.map(([x,z])=>{
    const h=altitude(cx+x,cz+z)
    if(h===null)throw Error('Memorial corner outside DEM')
    return h-ground
  })
  const top=Math.max(0,...floor)+.18
  const tiers=[
    {scale:1,y:top},{scale:1,y:top+.16},
    {scale:.86,y:top+.16},{scale:.86,y:top+.38},
    {scale:.68,y:top+.38},{scale:.68,y:top+.58},
    {scale:.49,y:top+.58},{scale:.49,y:top+2.8},
    {scale:.59,y:top+2.8},{scale:.59,y:top+3.02},
    {scale:.48,y:top+3.02},{scale:0,y:top+3.85}
  ]
  const vertices:number[]=[],colors:number[]=[]
  const c=new Color()
  const push=(v:Vector3,tone:number)=>{
    vertices.push(v.x,v.y,v.z)
    c.setRGB(tone,tone*.96,tone*.87)
    colors.push(c.r,c.g,c.b)
  }
  const triangle=(a:Vector3,b:Vector3,d:Vector3,tone:number,expected:Vector3)=>{
    if(b.clone().sub(a).cross(d.clone().sub(a)).dot(expected)<0){push(a,tone);push(d,tone);push(b,tone)}
    else{push(a,tone);push(b,tone);push(d,tone)}
  }
  const layer=(scale:number,y:number)=>ring.map(([x,z])=>new Vector3(x*scale,y,z*scale))
  const start=ring.map(([x,z],i)=>new Vector3(x,floor[i]-.025,z))
  const levels=[start,...tiers.map(t=>layer(t.scale,t.y))]
  for(let j=0;j<levels.length-1;j++){
    const a=levels[j],b=levels[j+1]
    for(let i=0;i<4;i++){
      const k=(i+1)%4
      const radial=new Vector3(a[i].x+a[k].x,0,a[i].z+a[k].z).normalize()
      const expected=Math.abs(a[i].y-b[i].y)<1e-8?new Vector3(0,1,0):radial
      const tone=j===0?.36:j<7?.44:j<11?.52:.43
      triangle(a[i],a[k],b[k],tone,expected)
      if(b[i].distanceToSquared(b[k])>1e-12)triangle(a[i],b[k],b[i],tone,expected)
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(vertices,3))
  g.setAttribute('color',new Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return {geometry:g,top}
}
export function createMonuments(){
  const group=new Group()
  group.name='V2.05 / monumentos cadastrados'
  const stone=new MeshStandardMaterial({color:'#9b9485',roughness:.92})
  const pale=new MeshStandardMaterial({vertexColors:true,roughness:.94})
  const bronze=new MeshStandardMaterial({color:'#4b5140',roughness:.56,metalness:.48})
  const plaque=new MeshStandardMaterial({color:'#555a4a',roughness:.63,metalness:.30})
  const cube=new BoxGeometry(1,1,1),sphere=new SphereGeometry(.5,18,12)
  const taper=new CylinderGeometry(.40,.50,1,12)
  for(const r of mappedMonuments()){
    const [x,z]=r.anchor,h=altitude(x,z)
    if(h===null)throw Error('Mapped monument outside DEM '+r.id)
    const root=new Group()
    root.name=r.id
    root.position.set(x,h-dem.originAltitude,z)
    root.userData={entityId:r.id,name:r.name,positionSource:'OSM snapshot',dimensionsSource:'artistic estimates; not measured',orientationSource:'not surveyed',representation:'original stylized silhouette; not a portrait'}
    if(r.type==='Polygon'){
      const {geometry,top}=memorialGeometry(r)
      const obelisk=new Mesh(geometry,pale)
      obelisk.castShadow=obelisk.receiveShadow=true
      root.add(obelisk)
      // Blank metal panels, each placed on the corresponding scaled surveyed face.
      const ring=r.paths[0].slice(0,-1)
      for(let i=0;i<ring.length;i++){
        const a=ring[i],b=ring[(i+1)%ring.length]
        const mx=(a[0]+b[0])/2-x,mz=(a[1]+b[1])/2-z
        const outward=new Vector3(mx,0,mz).normalize()
        const panel=new Mesh(cube,plaque)
        panel.scale.set(Math.hypot(b[0]-a[0],b[1]-a[1])*.30,1.13,.045)
        panel.position.set(mx*.49+outward.x*.025,top+1.65,mz*.49+outward.z*.025)
        panel.rotation.y=Math.atan2(outward.x,outward.z)
        panel.castShadow=panel.receiveShadow=true
        root.add(panel)
      }
      root.userData.footprint=r.geometry
    }else{
      const statue=r.tags.memorial==='statue'
      const width=statue?1.75:.88
      const corners=[[-1,-1],[-1,1],[1,-1],[1,1]].map(([a,b])=>altitude(x+a*width/2,z+b*width/2))
      if(corners.some(h=>h===null))throw Error('Missing monument support')
      const min=Math.min(h,...corners.map(v=>v!))-h-.03
      const base=Math.max(0,...corners.map(v=>v!-h))+.14
      const pedestal=statue?2.75:1.55
      const crest=base+pedestal
      const blocks=[box(0,(min+base)/2,0,width,base-min,width),box(0,base+.10,0,width*.90,.20,width*.90),box(0,base+pedestal*.49,0,width*.69,pedestal*.80,width*.69),box(0,crest-.09,0,width*.88,.18,width*.88)]
      root.add(batch('Pedestal de pedra',cube,stone,blocks))
      // Symmetric silhouettes intentionally avoid claiming an observed orientation.
      const p=width*.69/2+.027
      root.add(batch('Painéis sem inscrições reproduzidas',cube,plaque,[
        box(0,base+pedestal*.65,p,width*.44,.28,.045),
        box(0,base+pedestal*.65,-p,width*.44,.28,.045),
        box(p,base+pedestal*.65,0,.045,.28,width*.44),
        box(-p,base+pedestal*.65,0,.045,.28,width*.44)
      ]))
      if(statue){
        const body=[box(-.16,crest+.085,.07,.24,.17,.35),box(.16,crest+.085,.07,.24,.17,.35)]
        root.add(batch('Base da figura',cube,bronze,body))
        root.add(batch('Figura inteira estilizada',taper,bronze,[
          box(-.15,crest+.52,0,.22,.81,.25),box(.15,crest+.52,0,.22,.81,.25),
          box(0,crest+1.18,0,.55,.70,.34),
          {...box(-.36,crest+1.17,0,.16,.67,.18),rz:-.12},
          {...box(.36,crest+1.17,0,.16,.67,.18),rz:.12},
          box(0,crest+1.60,0,.17,.18,.18)
        ]))
        root.add(batch('Cabeça estilizada',sphere,bronze,[box(0,crest+1.83,0,.30,.37,.29)]))
      }else{
        root.add(batch('Busto estilizado',sphere,bronze,[
          box(0,crest+.19,0,.64,.39,.38),
          box(0,crest+.40,0,.18,.27,.19),
          box(0,crest+.62,0,.34,.43,.32)
        ]))
      }
    }
    group.add(root)
  }
  return group
}
