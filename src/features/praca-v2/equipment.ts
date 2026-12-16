import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial } from 'three'
import { dem } from './terrainModel'
import { artAltitude as altitude } from './cathedralGrade'
import survey from './survey.json'

const specs={
  'way/673893585':{kind:'newsstand',height:3.2,edge:1},
  'way/673893584':{kind:'florist',height:3.3,edge:1},
  'way/985862702':{kind:'police',height:3.35,edge:0}
} as const
export const mappedEquipment=()=>survey.records.filter(r=>r.category==='equipment'&&r.type==='Polygon')
type Entry=ReturnType<typeof mappedEquipment>[number]
type Point=[number,number,number]
type Vertex=[number,number,number]
type Part={points:Vertex[];color:string}

// All horizontal coordinates are a bilinear interpolation of the actual
// four footprint corners. No rectangular approximation or moved footprint.
export function equipmentFrame(r:Entry){
  const spec=specs[r.id as keyof typeof specs]
  if(!spec)throw Error('Unknown equipment '+r.id)
  const ring=r.paths[0].slice(0,-1)
  if(ring.length!==4)throw Error('Expected four corners '+r.id)
  const [cx,cz]=r.anchor,h=altitude(cx,cz)
  if(h===null)throw Error('Missing DEM '+r.id)
  const ordered=ring.map((_,i)=>ring[(i+spec.edge)%4])
  const at=(u:number,v:number,y:number):Point=>{
    const [a,b,c,d]=ordered
    const x=(1-v)*((1-u)*a[0]+u*b[0])+v*((1-u)*d[0]+u*c[0])
    const z=(1-v)*((1-u)*a[1]+u*b[1])+v*((1-u)*d[1]+u*c[1])
    return [x-cx,y,z-cz]
  }
  const floor=(u:number,v:number)=>{
    const [x,,z]=at(u,v,0),ground=altitude(x+cx,z+cz)
    if(ground===null)throw Error('Missing equipment corner')
    return ground-h
  }
  const base=Math.max(0,floor(0,0),floor(1,0),floor(1,1),floor(0,1))+.08
  return {at,floor,base,h,spec}
}
export function createEquipment(){
  const group=new Group()
  group.name='V2.06 / equipamentos cadastrados'
  const materials=new Map<string,MeshStandardMaterial>()
  const material=(color:string)=>{
    let m=materials.get(color)
    if(!m){m=new MeshStandardMaterial({color,roughness:.86,side:DoubleSide});materials.set(color,m)}
    return m
  }
  for(const r of mappedEquipment()){
    const {at,floor,base,h,spec}=equipmentFrame(r)
    const root=new Group()
    root.name=r.id
    root.position.set(r.anchor[0],h-dem.originAltitude,r.anchor[1])
    root.userData={entityId:r.id,name:r.name,footprint:r.geometry,positionSource:'OSM snapshot',heightEstimate:spec.height,orientationSource:'not surveyed',representation:'stylized exterior; no interior'}
    const parts:Part[]=[]
    const quad=(a:Vertex,b:Vertex,c:Vertex,d:Vertex,color:string)=>parts.push({points:[a,b,c,a,c,d],color})
    const roof=(u:number,v:number,y:number,color:string,w=1,d=1)=>{
      quad(at(u,v,y),at(u+w,v,y),at(u+w,v+d,y),at(u,v+d,y),color)
    }
    const face=(a:number[],b:number[],lo:number,hi:number,color:string)=>{
      quad(at(a[0],a[1],lo),at(b[0],b[1],lo),at(b[0],b[1],hi),at(a[0],a[1],hi),color)
    }
    const front=(u:number,w:number,v:number,lo:number,hi:number,color:string)=>face([u,v],[u+w,v],lo,hi,color)
    const sides=[[0,0],[1,0],[1,1],[0,1]]
    const colors=spec.kind==='newsstand'?{wall:'#516a57',base:'#4d514a',roof:'#42674e'}:spec.kind==='florist'?{wall:'#8e7761',base:'#6e5c4d',roof:'#d4c4a8'}:{wall:'#ded9cb',base:'#7e6c59',roof:'#c6c2b4'}
    // Exact OSM outer foundation follows corner elevations; top is horizontal.
    for(let i=0;i<4;i++){
      const a=sides[i],b=sides[(i+1)%4]
      quad(at(a[0],a[1],floor(a[0],a[1])-.025),at(b[0],b[1],floor(b[0],b[1])-.025),at(b[0],b[1],base),at(a[0],a[1],base),colors.base)
    }
    const wallTop=base+spec.height-(spec.kind==='newsstand'?.55:.28)
    const inset=.035
    const walls=[[inset,inset],[1-inset,inset],[1-inset,1-inset],[inset,1-inset]]
    for(let i=0;i<4;i++)face(walls[i],walls[(i+1)%4],base,wallTop,colors.wall)
    if(spec.kind==='newsstand'){
      const curve=(v:number)=>base+spec.height-.40+.40*Math.sin(Math.PI*v)
      for(let j=0;j<24;j++){
        const a=j/24,b=(j+1)/24
        quad(at(0,a,curve(a)),at(1,a,curve(a)),at(1,b,curve(b)),at(0,b,curve(b)),colors.roof)
        for(const u of [inset,1-inset])quad(at(u,a,wallTop),at(u,b,wallTop),at(u,b,curve(b)),at(u,a,curve(a)),colors.wall)
        // Thin painted ribs in the roof surface, not protruding beyond its footprint.
        for(let k=1;k<8;k++){
          const u=k/8
          quad(at(u-.003,a,curve(a)+.012),at(u+.003,a,curve(a)+.012),at(u+.003,b,curve(b)+.012),at(u-.003,b,curve(b)+.012),'#385240')
        }
      }
      for(const v of [0,1])front(0,1,v,wallTop,curve(v),'#42674e')
      front(.10,.80,.020,base+.43,wallTop-.16,'#35443d')
      front(.13,.74,.016,base+.48,base+1.02,'#a5a69a')
      front(.13,.74,.012,base+1.12,wallTop-.23,'#d2cbb8')
      const paper=['#c5b99b','#a36f56','#718a83','#d7c7a3']
      for(let j=0;j<2;j++)for(let i=0;i<9;i++){
        const u=.15+i*.079,lo=base+1.20+j*.42
        front(u,.060,.008,lo,lo+.34,paper[(i+j*2)%paper.length])
      }
      for(const u of [.085,.48,.895])front(u,.020,.004,base+.12,wallTop,'#526b59')
    }else if(spec.kind==='florist'){
      // Rounded-corner appearance via inset chamfered fascia (still inside OSM).
      const ring=[[.06,0],[.94,0],[1,.10],[1,.90],[.94,1],[.06,1],[0,.90],[0,.10]]
      for(let i=0;i<ring.length;i++)face(ring[i],ring[(i+1)%ring.length],wallTop,base+spec.height,colors.roof)
      const top=base+spec.height
      for(let i=0;i<ring.length;i++){
        const a=ring[i],b=ring[(i+1)%ring.length]
        parts.push({points:[at(.5,.5,top),at(a[0],a[1],top),at(b[0],b[1],top)],color:'#a79f87'})
      }
      front(.09,.82,.019,base+.35,wallTop-.18,'#536860')
      for(const u of [.06,.30,.55,.80,.92])front(u,.028,.008,base,wallTop,'#806954')
      // Exterior display colors, not a reconstruction of the current merchandise.
      for(let i=0;i<12;i++){
        const u=.10+i*.068
        front(u,.048,.004,base+.12,base+.50,'#80604a')
        front(u+.006,.036,.003,base+.50,base+.87,'#60774c')
        front(u+.013,.020,.002,base+.79,base+.94,['#d1ab82','#e2caa9','#a9746f'][i%3])
      }
      for(const v of [.07,.87])roof(.08,v,top+.012,'#64794d',.84,.06)
    }else{
      // Generic historical exterior volume only. No openings, security
      // equipment, internal layout, signage or operational detail modeled.
      for(let i=0;i<4;i++)face(sides[i],sides[(i+1)%4],base,base+.78,colors.base)
      roof(0,0,base+spec.height,colors.roof)
      for(let i=0;i<4;i++)face(sides[i],sides[(i+1)%4],wallTop,base+spec.height,colors.wall)
    }
    // Consolidate by material; one mesh per color within each equipment root.
    const batches=new Map<string,number[]>()
    for(const p of parts){
      const values=batches.get(p.color)??[]
      for(const v of p.points)values.push(...v)
      batches.set(p.color,values)
    }
    for(const [color,vertices] of batches){
      const g=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(vertices,3))
      g.computeVertexNormals()
      const mesh=new Mesh(g,material(color))
      mesh.castShadow=mesh.receiveShadow=true
      root.add(mesh)
    }
    group.add(root)
  }
  return group
}
