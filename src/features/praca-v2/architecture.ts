import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, ShapeUtils, Vector2 } from 'three'
import { dem } from './terrainModel'
import { artAltitude as altitude, cathedralFloor, palaceFloor, palaceFrontEdge, palaceDoorBay } from './cathedralGrade'
import survey from './survey.json'
import { mappedRoadSegments } from './roadSurfaces'

export const CATHEDRAL='way/131337293'
export const PALACE='way/150819853'
type Entry=(typeof survey.records)[number]
type Vertex=[number,number,number]
type P2=[number,number]
type Batch={positions:number[];colors:number[]}
const isLandmark=(id:string)=>id===CATHEDRAL||id===PALACE
export function mappedBuildings(){
  const [x,z,X,Z]=dem.bounds
  return survey.records.filter(r=>r.category==='building'&&r.type==='Polygon'&&!r.tags['building:part']&&r.paths.flat().every(p=>p[0]>=x&&p[0]<=X&&p[1]>=z&&p[1]<=Z))
}
export function buildingSpec(r:Entry){
  if(r.id===CATHEDRAL)return {height:27,body:13.2,levels:2,source:'artistic estimate of tower height'}
  const height=Number(r.tags.height),levels=Number(r.tags['building:levels'])
  const valid=Number.isFinite(height)&&height>0&&height<=200
  const levelValid=Number.isFinite(levels)&&levels>=1&&levels<=60
  const h=valid?height:levelValid?levels*3:9
  return {height:h,body:h,levels:levelValid?Math.floor(levels):Math.max(1,Math.round(h/3)),source:valid?'OSM height (unverified)':levelValid?'OSM building:levels × 3 m (estimate)':'9 m fallback (estimate)'}
}
function pointIn(p:P2,ring:P2[]){
  let hit=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j]
    if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit
  }
  return hit
}
function signedArea(ring:P2[]){
  return ring.reduce((s,p,i)=>{const q=ring[(i+1)%ring.length];return s+p[0]*q[1]-q[0]*p[1]},0)/2
}
function hash(s:string){let n=2166136261;for(const c of s)n=Math.imul(n^c.charCodeAt(0),16777619);return (n>>>0)/4294967296}

export type FacadeKind='retail'|'office'|'bank'|'context'
export function facadeKind(r:Entry):FacadeKind{
  if(isLandmark(r.id))return 'context'
  if(r.tags.amenity==='bank')return 'bank'
  if(r.tags.building==='retail'||r.tags.shop||['pharmacy','fast_food'].includes(r.tags.amenity??''))return 'retail'
  return r.tags.building==='commercial'?'office':'context'
}
const streets=mappedRoadSegments()
// The nearest street-facing edge is inferred, never a surveyed entrance.
export function facadeFront(r:Entry):number{
  const ring=r.paths[0].slice(0,-1).map(([x,z]):P2=>[x,z])
  const sign=signedArea(ring)>0?1:-1
  let best=Infinity,selected=-1
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)
    if(l<3)continue
    const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,nx=dz/l*sign,nz=-dx/l*sign
    for(const street of streets){
      const vx=street.b[0]-street.a[0],vz=street.b[1]-street.a[1]
      const t=Math.max(0,Math.min(1,((x-street.a[0])*vx+(z-street.a[1])*vz)/(vx*vx+vz*vz||1)))
      const qx=street.a[0]+vx*t-x,qz=street.a[1]+vz*t-z,dist=Math.hypot(qx,qz)
      if(dist<.1||dist>28||(qx*nx+qz*nz)/dist<.5)continue
      const score=dist-l*.035
      if(score<best){best=score;selected=i}
    }
  }
  return selected
}

export function createArchitecture(detail=true,include:(id:string)=>boolean=()=>true,groundAt=altitude){
  const group=new Group()
  group.name=detail?'V2.15 / arquitetura cadastrada':'V2.14 / arquitetura cadastrada'
  const masonry=new MeshStandardMaterial({vertexColors:true,roughness:.91,side:DoubleSide})
  for(const r of mappedBuildings().filter(r=>include(r.id))){
    const [cx,cz]=r.anchor
    const rings=r.paths.map(path=>path.slice(0,-1).map(([x,z]):P2=>[x-cx,z-cz]))
    const outer=rings[0],spec=buildingSpec(r)
    const inside=(p:P2)=>pointIn(p,outer)&&!rings.slice(1).some(h=>pointIn(p,h))
    const gnd=(p:P2)=>{
      const y=groundAt(p[0]+cx,p[1]+cz)
      if(y===null)throw Error('Missing DEM '+r.id)
      return y-dem.originAltitude
    }
    const edgePoints=rings.flatMap(ring=>ring.flatMap((a,i)=>{
      const b=ring[(i+1)%ring.length],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2))
      return Array.from({length:n},(_,k):P2=>[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n])
    }))
    // Use all DEM grid points inside the original footprint as well as perimeter samples.
    const surface=edgePoints.map(gnd)
    const [minX,minZ,maxX,maxZ]=dem.bounds
    for(let z=minZ;z<=maxZ;z+=dem.step)for(let x=minX;x<=maxX;x+=dem.step){
      const p:P2=[x-cx,z-cz]
      if(inside(p))surface.push(gnd(p))
    }
    const datum=r.id===CATHEDRAL?cathedralFloor-dem.originAltitude:r.id===PALACE?palaceFloor-dem.originAltitude:Math.max(...surface)+.08
    const root=new Group()
    root.name=r.id
    root.position.set(cx,datum,cz)
    root.userData={entityId:r.id,name:r.name,footprint:r.geometry,height:spec.height,heightSource:spec.source,positionSource:'OSM snapshot',facadeSource:'artistic estimate; not surveyed',landmark:isLandmark(r.id)}
    const kind=facadeKind(r),front=kind==='context'?-1:facadeFront(r)
    root.userData.facadeKind=kind
    root.userData.frontEdge=front
    root.userData.facadeDetail=detail&&!isLandmark(r.id)?'stylized exterior; inferred street-facing edge; no surveyed openings':'baseline exterior'
    const batch:Batch={positions:[],colors:[]}
    const tint=new Color()
    const tri=(a:Vertex,b:Vertex,c:Vertex,color:string)=>{
      tint.set(color)
      for(const p of [a,b,c]){batch.positions.push(...p);batch.colors.push(tint.r,tint.g,tint.b)}
    }
    const quad=(a:Vertex,b:Vertex,c:Vertex,d:Vertex,color:string)=>{tri(a,b,c,color);tri(a,c,d,color)}
    const v=(p:P2,y:number):Vertex=>[p[0],y,p[1]]
    const palette=['#c7b9a4','#d4c8b5','#b3b7aa','#c9c3af','#c8b4a3','#d0c9bc']
    const cathedral=r.id===CATHEDRAL,palace=r.id===PALACE,landmark=cathedral||palace
    const wall=cathedral?'#d9c58d':palace?'#d1a19c':palette[Math.floor(hash(r.id)*palette.length)]
    const trim=cathedral?'#f3e9cc':palace?'#f1ded2':'#dbd2be'
    const roof=landmark?'#826351':'#8c8c80'
    const body=spec.body
    for(const ring of rings){
      for(let i=0;i<ring.length;i++){
        const a=ring[i],b=ring[(i+1)%ring.length]
        const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2))
        for(let k=0;k<n;k++){
          const p:P2=[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]
          const q:P2=[a[0]+(b[0]-a[0])*(k+1)/n,a[1]+(b[1]-a[1])*(k+1)/n]
          quad(v(p,gnd(p)-datum-.035),v(q,gnd(q)-datum-.035),v(q,0),v(p,0),'#8e897c')
        }
        quad(v(a,0),v(b,0),v(b,body),v(a,body),wall)
      }
    }
    const all=rings.flat(),contour=outer.map(p=>new Vector2(...p)),holes=rings.slice(1).map(h=>h.map(p=>new Vector2(...p)))
    for(const [a,b,c] of ShapeUtils.triangulateShape(contour,holes)){
      // Explicit top-facing winding in X/Y/Z.
      const p=all[a],q=all[b],s=all[c]
      const cross=(q[0]-p[0])*(s[1]-p[1])-(q[1]-p[1])*(s[0]-p[0])
      if(cross>0)tri(v(p,body),v(s,body),v(q,body),roof)
      else tri(v(p,body),v(q,body),v(s,body),roof)
    }
    const sign=signedArea(outer)>0?1:-1
    // Wall decoration is a thin overlay on actual exterior faces. A 1–5 cm
    // offset avoids z-fighting; it does not move the surveyed wall.
    const face=(edge:number)=>{
      const a=outer[edge],b=outer[(edge+1)%outer.length]
      const length=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/length,uz=(b[1]-a[1])/length
      const nx=uz*sign,nz=-ux*sign
      const at=(x:number,y:number,d=.025):Vertex=>[a[0]+ux*x+nx*d,y,a[1]+uz*x+nz*d]
      const rect=(x:number,y:number,w:number,h:number,color:string,d=.025)=>{
        quad(at(x,y,d),at(x+w,y,d),at(x+w,y+h,d),at(x,y+h,d),color)
      }
      const arch=(x:number,y:number,w:number,h:number,color:string,d=.035)=>{
        const radius=w/2,spring=y+h-radius
        rect(x,y,w,h-radius,color,d)
        const center=at(x+w/2,spring,d)
        for(let k=0;k<12;k++){
          const t=k*Math.PI/12,s=(k+1)*Math.PI/12
          tri(center,at(x+w/2+Math.cos(t)*radius,spring+Math.sin(t)*radius,d),at(x+w/2+Math.cos(s)*radius,spring+Math.sin(s)*radius,d),color)
        }
      }
      return {a,b,length,at,rect,arch}
    }
    if(palace){
      for(let edge=0;edge<outer.length;edge++){
        const f=face(edge)
        if(f.length<2)continue
        for(const y of [.28,4.5,9.05,9.72])f.rect(0,y,f.length,.20,trim,.032)
        const count=Math.max(1,Math.floor(f.length/3.05)),step=f.length/count
        for(let i=0;i<count;i++){
          const mid=(i+.5)*step,w=Math.min(1.42,step*.58)
          f.rect(i*step+.07,.42,.22,8.55,trim,.045)
          for(const y of [1.0,5.35]){
            if(edge===palaceFrontEdge&&i===palaceDoorBay&&y===1.0){
              f.arch(mid-w/2-.12,0,w+.24,3.84,trim,.04)
              f.arch(mid-w/2,.02,w,3.57,'#4c5754',.052)
              f.rect(mid-.035,.02,.07,2.98,'#b5b6a4',.059)
              continue
            }
            f.arch(mid-w/2-.12,y-.13,w+.24,2.82,trim,.04)
            f.arch(mid-w/2,y,w,2.55,'#4c5754',.052)
            f.rect(mid-.035,y,.07,1.98,'#b5b6a4',.059)
            f.rect(mid-w/2,y+1.04,w,.075,'#b5b6a4',.059)
            f.rect(mid-w*.7,y-.15,w*1.4,.13,trim,.061)
          }
          const x=mid-w*.65,y=4.18
          f.rect(x,y,w*1.3,.11,trim,.056)
          for(let k=0;k<5;k++)f.rect(x+k*w*1.3/4,y+.11,.065,.25,trim,.055)
          f.rect(x,y+.36,w*1.3,.10,trim,.055)
        }
      }
    }else if(cathedral){
      const f=face(0),w=f.length
      for(const y of [.40,5.7,12.8])f.rect(0,y,w,.25,trim,.04)
      for(const p of [.16,.50,.84]){
        const x=w*p,door=p===.50?3:2.1
        f.arch(x-door/2-.24,.0,door+.48,5.15,trim,.04)
        f.arch(x-door/2,.02,door,4.8,'#565247',.055)
        for(const side of [-1,1]){
          const xx=x+side*(door/2+.42)
          f.rect(xx-.16,.4,.32,5.0,trim,.06)
          f.rect(xx-.31,.37,.62,.22,trim,.065)
          f.rect(xx-.31,5.18,.62,.22,trim,.065)
        }
        tri(f.at(x-door/2-.65,5.52,.06),f.at(x+door/2+.65,5.52,.06),f.at(x,6.50,.06),trim)
      }
      const disk=(x:number,y:number,radius:number,color:string,d:number)=>{
        const c=f.at(x,y,d)
        for(let i=0;i<36;i++){const a=i*Math.PI/18,b=(i+1)*Math.PI/18;tri(c,f.at(x+Math.cos(a)*radius,y+Math.sin(a)*radius,d),f.at(x+Math.cos(b)*radius,y+Math.sin(b)*radius,d),color)}
      }
      disk(w/2,10.25,1.17,trim,.052);disk(w/2,10.25,.91,'#d9d7c2',.062)
      f.rect(w/2-.045,10.25,.09,.59,'#4d5148',.073)
      f.rect(w/2,10.20,.49,.10,'#4d5148',.073)
      for(let i=0;i<12;i++){const a=i*Math.PI/6;disk(w/2+Math.sin(a)*.74,10.25+Math.cos(a)*.74,.042,'#4d5148',.073)}
      // Twin towers: horizontal plans are inset into the actual front edge.
      // No extensions outside the footprint; the 27 m silhouette is estimated.
      const tower=(mid:number)=>{
        const half=Math.min(2.48,w*.108),start=mid-half,end=mid+half
        const p=(x:number,d:number):P2=>{const a=f.at(x,0,-d);return [a[0],a[2]]}
        const corners=[p(start,.38),p(end,.38),p(end,5.3),p(start,5.3)]
        if(!corners.every(inside))throw Error('Cathedral tower leaves mapped footprint')
        const center:P2=[corners.reduce((s,p)=>s+p[0],0)/4,corners.reduce((s,p)=>s+p[1],0)/4]
        const layer=(scale:number,y:number)=>corners.map(p=>v([center[0]+(p[0]-center[0])*scale,center[1]+(p[1]-center[1])*scale],y))
        const stages=[{s:1,y:body},{s:1,y:16.7},{s:1.04,y:16.7},{s:1.04,y:17.0},{s:.78,y:17.0},{s:.78,y:21.0},{s:.94,y:21.0},{s:.94,y:21.3},{s:.86,y:21.3},{s:.80,y:22.1},{s:.61,y:23.0},{s:.30,y:23.8},{s:.14,y:24.25},{s:.12,y:25.25},{s:0,y:26.0}]
        for(let i=0;i<stages.length-1;i++){
          const a=layer(stages[i].s,stages[i].y),b=layer(stages[i+1].s,stages[i+1].y)
          for(let k=0;k<4;k++)quad(a[k],a[(k+1)%4],b[(k+1)%4],b[k],i===2||i===6||i>=8?trim:i===4?'#a99a72':wall)
        }
        // Narrow dark lantern panels on the estimated front of the tower.
        f.arch(mid-.65,17.48,1.3,2.9,'#56574d',-.38-4.92*.11+.022)
        // Cross silhouette, entirely above tower centre.
        const top=26.0
        const x=center[0],z=center[1]
        quad([x-.065,top,z],[x+.065,top,z],[x+.065,27,z],[x-.065,27,z],'#5d5b4d')
        quad([x-.43,26.62,z],[x+.43,26.62,z],[x+.43,26.75,z],[x-.43,26.75,z],'#5d5b4d')
        quad([x,top,z-.065],[x,top,z+.065],[x,27,z+.065],[x,27,z-.065],'#5d5b4d')
      }
      tower(w*.16);tower(w*.84)
      for(let edge=1;edge<outer.length;edge++){
        const s=face(edge)
        if(s.length<4)continue
        s.rect(0,body-.28,s.length,.23,trim,.04)
        for(let i=0,n=Math.max(1,Math.floor(s.length/4.8));i<n;i++){
          const x=(i+.5)*s.length/n
          s.arch(x-.76,5.0,1.52,4.0,trim,.035)
          s.arch(x-.58,5.18,1.16,3.64,'#646b5e',.046)
        }
      }
    }else{
      // All openings are illustrative overlays on solid mapped walls.
      for(let edge=0;edge<outer.length;edge++){
        const f=face(edge)
        if(f.length<3.0)continue
        const floors=Math.min(spec.levels,20),pitch=body/floors
        const bays=Math.max(1,Math.min(18,Math.floor(f.length/3.2)))
        for(let level=0;level<floors;level++){
          const y=level*pitch
          if(level>0)f.rect(0,y-.06,f.length,.12,trim,.031)
          const frontage=detail&&edge===front&&kind!=='context'&&level===0
          if(frontage){
            const shop=kind==='retail',cell=f.length/bays,top=Math.min(3.1,pitch*.82),base=Math.min(.35,top*.16)
            const accent=['#59665d','#706655','#6e777b','#8a7863'][Math.floor(hash(r.id+'shop')*4)]
            f.rect(.04,top+.06,f.length-.08,Math.min(.34,pitch-top-.06),accent,.052)
            for(let bay=0;bay<bays;bay++){
              const left=bay*cell,door=bay===Math.floor(bays/2),w=cell*.77,x=left+(cell-w)/2,h=top-(door?.04:base)-.10,lo=door?.04:base
              f.rect(x-.06,lo-.025,w+.12,h+.075,'#514f49',.043)
              f.rect(x,lo,w,h,door?'#414b4a':shop?'#526664':'#65716e',.061)
              f.rect(x+w*.06,lo+h*.63,w*.88,h*.30,'#85918a',.068)
              f.rect(x+w/2-.025,lo,.05,h,'#a7aaa1',.079)
              f.rect(x,lo+h*.61,w,.045,'#a7aaa1',.079)
              if(door)f.rect(x+w*.78,lo+h*.45,.035,.20,'#c1bba9',.087)
              else f.rect(x,lo-.045,w,.07,'#918b7e',.087)
              if(shop)f.rect(left+.06,top-.035,cell-.12,.08,accent,.088)
            }
            continue
          }
          for(let bay=0;bay<bays;bay++){
            const cell=f.length/bays,ww=Math.min(1.48,cell*.54)
            const x=(bay+.5)*cell-ww/2,yy=y+pitch*.25,hh=pitch*.48
            f.rect(x-.07,yy-.07,ww+.14,hh+.14,trim,.032)
            f.rect(x,yy,ww,hh,'#697a78',.047)
            if(detail){
              f.rect(x+.035,yy+hh*.62,ww-.07,hh*.30,'#87938d',.055)
              f.rect(x+ww/2-.023,yy,.046,hh,'#a6a99f',.067)
              f.rect(x,yy+hh*.50,ww,.048,'#a6a99f',.068)
              f.rect(x-.08,yy-.085,ww+.16,.065,'#a7a093',.085)
            }
          }
        }
      }
    }
    const geometry=new BufferGeometry()
    geometry.setAttribute('position',new Float32BufferAttribute(batch.positions,3))
    geometry.setAttribute('color',new Float32BufferAttribute(batch.colors,3))
    geometry.computeVertexNormals()
    const mesh=new Mesh(geometry,masonry)
    mesh.castShadow=mesh.receiveShadow=true
    root.add(mesh)
    group.add(root)
  }
  return group
}
