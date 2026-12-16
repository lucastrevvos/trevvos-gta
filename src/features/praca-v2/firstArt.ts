import {
  BufferGeometry, Color, DataTexture, Float32BufferAttribute, Group, InstancedMesh,
  LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, Object3D, IcosahedronGeometry,
  RepeatWrapping, RGBAFormat, SRGBColorSpace, Vector3, DoubleSide, type Texture
} from 'three'
import { clipSegment, dem } from './terrainModel'
import { artAltitude as altitude, buildArtTerrain as buildTerrain } from './cathedralGrade'
import survey from './survey.json'
import { createRoadSurfaces } from './roadSurfaces'
import { createSidewalks } from './sidewalks'

const fig=survey.records.find(r=>r.id==='node/5711754286')!
const plaza=survey.records.find(r=>r.id===survey.plazaId)!
export const FIGUEIRA = {id:fig.id,x:fig.anchor[0],z:fig.anchor[1],height:13,diameter:3.1,crownRadius:15}
export const PAVING_TILE_METERS=2
export const MASK_SIZE=1024
function rng(seed:number){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
function hash(x:number,y:number){
  let n=Math.imul(x,374761393)+Math.imul(y,668265263)
  n=Math.imul(n^(n>>>13),1274126177)
  return ((n^(n>>>16))>>>0)/4294967296
}
function inside(x:number,z:number,ring:number[][]){
  let hit=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j]
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit
  }
  return hit
}
export function mappedPavingSegments(){
  return survey.records.filter(r=>r.category==='path'&&r.inside&&['footway','path','pedestrian'].includes(r.tags.highway??''))
    .flatMap(r=>{
      const raw=Number(r.tags.width)
      const width=Number.isFinite(raw)&&raw>0&&raw<=12?raw:2.2
      return r.paths.flatMap(path=>path.slice(1).flatMap((b,i)=>{
        const pair=clipSegment(path[i],b)
        return pair?[{id:r.id,a:pair[0],b:pair[1],width}]:[]
      }))
    })
}
function texture(bytes:Uint8Array,size:number,color=false){
  const t=new DataTexture(bytes,size,size,RGBAFormat)
  if(color)t.colorSpace=SRGBColorSpace
  t.magFilter=LinearFilter
  t.minFilter=LinearMipmapLinearFilter
  t.generateMipmaps=true
  t.needsUpdate=true
  return t
}
// Original irregular stone cells, seamless tile; no copied mosaic motifs.
// Each cell's distance to its neighbouring bisectors controls the bevel.
export type PavingStyle='detailed'|'baseline'|'study'
export function stoneTextures(size=512,style:PavingStyle='detailed'){
  const cells=22
  const baseline=style==='baseline'
  const color=new Uint8Array(size*size*4),height=new Uint8Array(color.length)
  const wrap=(n:number)=>((n%cells)+cells)%cells
  const jitter=baseline?.66:.46
  const seeds=Array.from({length:cells*cells},(_,i)=>{const x=i%cells,y=Math.floor(i/cells);return [(hash(x,y)-.5)*jitter,(hash(y+91,x+23)-.5)*jitter]})
  const seed=(x:number,y:number)=>{const s=seeds[wrap(y)*cells+wrap(x)];return [x+.5+s[0],y+.5+s[1]]}
  for(let py=0;py<size;py++)for(let px=0;px<size;px++){
    const x=(px+.5)/size*cells,y=(py+.5)/size*cells,bx=Math.floor(x),by=Math.floor(y)
    let best=Infinity,cx=bx,cy=by,ax=0,ay=0
    for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
      const s=seed(bx+i,by+j),d=(s[0]-x)**2+(s[1]-y)**2
      if(d<best){best=d;cx=bx+i;cy=by+j;ax=s[0];ay=s[1]}
    }
    let edge=Infinity
    for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
      if(bx+i===cx&&by+j===cy)continue
      const s=seed(bx+i,by+j),dx=s[0]-ax,dy=s[1]-ay
      edge=Math.min(edge,((s[0]-x)**2+(s[1]-y)**2-best)/(2*Math.hypot(dx,dy)))
    }
    const r=hash(wrap(cx)+17,wrap(cy)+66),grain=(hash(px+201,py+37)-.5)*14
    const bevel=Math.max(0,Math.min(1,(edge-(baseline?.035:.025))/(baseline?.065:.045)))
    // Original abstract lozenge sample, NOT a reconstruction of any Hassis panel.
    const ix=wrap(cx),iy=wrap(cy),diamond=Math.abs(ix-10.5)+Math.abs(iy-10.5)
    const dark=style==='study'?(diamond>=6&&diamond<=8||diamond>=13&&diamond<=15):r<(baseline?.07:.035)
    const base=baseline?(dark?83:181+r*37):(dark?48+r*22:207+r*28)
    const k=(py*size+px)*4
    const value=base+grain
    const mortar=baseline?76:112
    color[k]=Math.round(mortar+(value+(baseline?8:3)-mortar)*bevel)
    color[k+1]=Math.round(mortar-4+(value+(baseline?4:1)-(mortar-4))*bevel)
    color[k+2]=Math.round(mortar-12+(value-(mortar-12))*bevel)
    color[k+3]=255
    const h=Math.round(35+bevel*(170+r*25+grain))
    height[k]=height[k+1]=height[k+2]=h;height[k+3]=255
  }
  const map=texture(color,size,true),bump=texture(height,size)
  for(const t of [map,bump]){t.wrapS=t.wrapT=RepeatWrapping;t.channel=1}
  return {map,bump}
}
// The mask contains only mapped pedestrian paths, not an invented garden plan.
export function pavingMask(size=MASK_SIZE){
  const [minX,minZ,maxX,maxZ]=dem.bounds,sx=(maxX-minX)/size,sz=(maxZ-minZ)/size
  const bytes=new Uint8Array(size*size*4)
  for(let i=3;i<bytes.length;i+=4)bytes[i]=255
  for(const segment of mappedPavingSegments()){
    const {a,b,width}=segment,r=width/2,dx=b[0]-a[0],dz=b[1]-a[1]
    const length=dx*dx+dz*dz
    if(length<1e-8)continue
    const x0=Math.max(0,Math.floor((Math.min(a[0],b[0])-r-minX)/sx)),x1=Math.min(size-1,Math.ceil((Math.max(a[0],b[0])+r-minX)/sx))
    const z0=Math.max(0,Math.floor((Math.min(a[1],b[1])-r-minZ)/sz)),z1=Math.min(size-1,Math.ceil((Math.max(a[1],b[1])+r-minZ)/sz))
    for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
      const x=minX+(i+.5)*sx,z=minZ+(j+.5)*sz
      if(!inside(x,z,plaza.paths[0]))continue
      const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/length))
      if(Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)<=r){
        const k=(j*size+i)*4
        bytes[k]=bytes[k+1]=bytes[k+2]=255
      }
    }
  }
  const t=texture(bytes,size)
  t.generateMipmaps=false;t.minFilter=LinearFilter
  return t
}
export function createPaving(){
  const geometry=buildTerrain(),p=geometry.attributes.position
  const uv:number[]=[],uv1:number[]=[]
  const [minX,minZ,maxX,maxZ]=dem.bounds
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)
    p.setY(i,p.getY(i)+.045)
    uv.push((x-minX)/(maxX-minX),(z-minZ)/(maxZ-minZ))
    uv1.push(x/PAVING_TILE_METERS,z/PAVING_TILE_METERS)
  }
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geometry.setAttribute('uv1',new Float32BufferAttribute(uv1,2))
  const {map,bump}=stoneTextures(),mask=pavingMask()
  const material=new MeshStandardMaterial({map,bumpMap:bump,bumpScale:.018,roughness:.94,alphaMap:mask,alphaTest:.48})
  const mesh=new Mesh(geometry,material)
  mesh.name='Pavimento / apenas caminhos OSM'
  mesh.receiveShadow=true
  const textures=[map,bump,mask],styles=new Map<PavingStyle,{map:DataTexture;bump:DataTexture}>([['detailed',{map,bump}]])
  function setStyle(style:PavingStyle){
    let entry=styles.get(style)
    if(!entry){entry=stoneTextures(512,style);styles.set(style,entry);textures.push(entry.map,entry.bump)}
    material.map=entry.map;material.bumpMap=entry.bump;material.bumpScale=style==='baseline'?.018:.009;material.needsUpdate=true
    mesh.userData.pavingStyle=style
  }
  setStyle('detailed')
  return {mesh,textures,setStyle}
}
type Sample={p:Vector3;r:number}
// Swept tapered, ridged branches with shared vertex colours and true junctions.
function woodGeometry(tubes:Sample[][],detail=false){
  const p:number[]=[],c:number[]=[],idx:number[]=[]
  const base=new Color('#897158'),dark=new Color('#594b3b'),color=new Color()
  const sides=detail?32:14
  for(const path of tubes){
    const start=p.length/3
    for(let i=0;i<path.length;i++){
      const s=path[i],axis=path[Math.min(path.length-1,i+1)].p.clone().sub(path[Math.max(0,i-1)].p).normalize()
      const u=new Vector3(0,1,0).cross(axis)
      if(u.lengthSq()<.0001)u.set(1,0,0)
      u.normalize()
      const v=axis.clone().cross(u).normalize()
      for(let j=0;j<=sides;j++){
        const a=j/sides*Math.PI*2,r=s.r*(1+.12*Math.cos(a*5+i*.7)+.05*Math.sin(a*9+i)+(detail?.035*Math.sin(a*19+i*.8):0))
        const vtx=s.p.clone().addScaledVector(u,Math.cos(a)*r).addScaledVector(v,Math.sin(a)*r)
        p.push(vtx.x,vtx.y,vtx.z)
        color.copy(base).lerp(dark,.24+.2*Math.cos(a*5+i*.7)+(detail?.13*(1+Math.sin(a*19+i*.8)):0))
        c.push(color.r,color.g,color.b)
        if(i<path.length-1&&j<sides){
          const k=start+i*(sides+1)+j,n=k+sides+1
          idx.push(k,k+1,n,k+1,n+1,n)
        }
      }
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(p,3));g.setAttribute('color',new Float32BufferAttribute(c,3));g.setIndex(idx);g.computeVertexNormals()
  return g
}
// Short curved leaf geometry; individual leaves, not solid green blobs.
function leafGeometry(){
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute([0,0,-.5,-.30,.04,-.12,-.22,.05,.30,0,0,.5,.22,.05,.30,.30,.04,-.12,0,.15,0],3))
  g.setIndex([0,6,1,1,6,2,2,6,3,3,6,4,4,6,5,5,6,0])
  g.computeVertexNormals()
  return g
}
export function createFigueira(detail=true){
  const root=new Group(),ground=altitude(FIGUEIRA.x,FIGUEIRA.z)
  if(ground===null)throw Error('Figueira outside terrain')
  root.name=FIGUEIRA.id
  root.position.set(FIGUEIRA.x,ground-dem.originAltitude,FIGUEIRA.z)
  root.userData={entityId:FIGUEIRA.id,heightSource:'13 m published; DAP 3.10 m; crown and limbs estimated',detail,illustrativeSupports:[] as number[][]}
  const random=rng(5711754286),tubes:Sample[][]=[],clusters:{p:Vector3;r:number}[]=[]
  const vec=(x:number,y:number,z:number)=>new Vector3(x,y,z)
  // Five coalescing buttresses, oriented by a deterministic artistic study.
  for(let i=0;i<5;i++){
    const a=i*Math.PI*2/5
    tubes.push([{p:vec(Math.cos(a)*.64,-.15,Math.sin(a)*.64),r:1.03},{p:vec(Math.cos(a)*.42,1.3,Math.sin(a)*.42),r:1.02},{p:vec(Math.cos(a)*.35,3.2,Math.sin(a)*.35),r:.76},{p:vec(Math.cos(a)*1.25,5.3,Math.sin(a)*1.25),r:.49}])
  }
  // Surface roots follow the existing DEM rather than a flat invented plinth.
  for(let i=0;i<11;i++){
    const a=i*2.399963,r=2.5+random()*2.2
    const foot=(dist:number,offset:number)=>{
      const x=Math.cos(a)*dist,z=Math.sin(a)*dist
      return vec(x,(altitude(FIGUEIRA.x+x,FIGUEIRA.z+z)??ground)-ground+offset,z)
    }
    tubes.push([{p:foot(.75,1.4),r:.48},{p:foot(1.6,.55),r:.42},{p:foot(r*.7,.15),r:.23},{p:foot(r,.03),r:.045}])
  }
  for(let i=0;i<10;i++){
    const a=i*2.399963+random()*.22,reach=9+random()*3.6,h=3.8+random()*1.7
    const direction=(r:number,y:number,offset=0)=>vec(Math.cos(a+offset)*r,y,Math.sin(a+offset)*r)
    const mid=direction(reach*.42,h+1.0),tip=direction(reach,h+1.4,.08)
    if(i%2===0)root.userData.illustrativeSupports.push(direction(reach*.73,h+.55,.13).toArray())
    tubes.push([{p:direction(.8,h-.7),r:.58+random()*.24},{p:direction(2.8,h+.45,-.06),r:.5},{p:mid,r:.36},{p:direction(reach*.73,h+.55,.13),r:.23},{p:tip,r:.07}])
    for(let j=0;j<5;j++){
      const t=.35+j*.135,angle=a+(j%2?1:-1)*(.38+random()*.35)
      const start=direction(reach*t,h+1.0)
      const length=2.7+random()*2.0
      const end=start.clone().add(vec(Math.cos(angle)*length,2+random()*2.7,Math.sin(angle)*length))
      end.y=Math.min(end.y,10.4)
      const fork=start.clone().lerp(end,.58);fork.y-=.45
      tubes.push([{p:start,r:.19},{p:fork,r:.115},{p:end,r:.022}])
      for(let k=0;k<4;k++){
        const ang=angle+k*2.399963
        const p=end.clone().add(vec(Math.cos(ang)*1.2,(random()-.35)*1.8,Math.sin(ang)*1.2))
        const radial=Math.hypot(p.x,p.z)
        if(radial>12.7){p.x*=12.7/radial;p.z*=12.7/radial}
        p.y=Math.min(11.2,p.y)
        clusters.push({p,r:1.4+random()*.5})
      }
    }
    // Aerial roots and dense upper interior foliage.
    if(i%2===0){
      const p=direction(reach*.52,h+.8)
      tubes.push([{p,r:.095},{p:p.clone().add(vec(.14,-1.7,-.09)),r:.065},{p:p.clone().add(vec(.24,-3.4,-.16)),r:.025}])
    }
  }
  for(let i=0;i<18;i++){
    const a=i*2.399963,r=1.2+(i%5)*1.55
    clusters.push({p:vec(Math.cos(a)*r,10.2+random()*.8,Math.sin(a)*r),r:1.4+random()*.5})
  }
  const wood=new Mesh(woodGeometry(tubes,detail),new MeshStandardMaterial({vertexColors:true,roughness:1,side:DoubleSide}))
  wood.castShadow=wood.receiveShadow=true
  root.add(wood)
  const per=140,count=clusters.length*per
  const leaves=new InstancedMesh(leafGeometry(),new MeshStandardMaterial({color:'#ffffff',roughness:.83,side:DoubleSide}),count)
  const temp=new Object3D(),palette=['#345b35','#527b41','#749749','#9aaf62'].map(c=>new Color(c))
  let index=0
  for(const cluster of clusters)for(let i=0;i<per;i++){
    const y=1-2*(i+.5)/per,a=i*2.399963+random()*.32,rr=Math.sqrt(1-y*y),r=cluster.r*(.45+.55*Math.cbrt(random()))
    temp.position.copy(cluster.p).add(vec(Math.cos(a)*rr*r,y*r*.68,Math.sin(a)*rr*r))
    temp.rotation.set(random()*2.5,random()*Math.PI*2,random()*2.5)
    const size=detail?.28+random()*.25:.20+random()*.23
    temp.scale.set(size,size,size)
    temp.updateMatrix()
    leaves.setMatrixAt(index,temp.matrix)
    leaves.setColorAt(index,palette[Math.max(0,Math.min(3,Math.floor(random()*3+y*.45+.5)))])
    index++
  }
  leaves.instanceMatrix.needsUpdate=true
  if(leaves.instanceColor)leaves.instanceColor.needsUpdate=true
  leaves.computeBoundingSphere()
  leaves.castShadow=leaves.receiveShadow=true
  root.add(leaves)
  if(detail){
    // Modest inner lobes fill gaps while retaining the silhouette, branch
    // coordinates and original individual-leaf budget.
    const core=new InstancedMesh(new IcosahedronGeometry(1,1),new MeshStandardMaterial({color:'#ffffff',roughness:1,flatShading:true}),clusters.length)
    const colors=['#294c30','#395e36','#51713c','#668447'].map(c=>new Color(c))
    clusters.forEach((cluster,i)=>{
      temp.position.copy(cluster.p);temp.rotation.set(.1,i*2.399963,0)
      temp.scale.set(cluster.r*.86,cluster.r*.57,cluster.r*.82);temp.updateMatrix()
      core.setMatrixAt(i,temp.matrix);core.setColorAt(i,colors[i%colors.length])
    })
    core.name='Figueira / núcleo da copa';core.userData.keepFullDetail=true
    core.instanceMatrix.needsUpdate=true;if(core.instanceColor)core.instanceColor.needsUpdate=true
    core.computeBoundingSphere();core.castShadow=core.receiveShadow=true;root.add(core)
  }
  return root
}
// Stage 04: only the geometry actually present in the pinned OSM survey.
export function mappedTrees(){
  return survey.records.filter(r=>r.category==='tree'&&r.type==='Point'&&r.id!==FIGUEIRA.id)
}
export function mappedGardens(){
  return survey.records.filter(r=>r.category==='garden'&&r.type==='Polygon')
}
export function gardenMask(size=MASK_SIZE){
  const [minX,minZ,maxX,maxZ]=dem.bounds,sx=(maxX-minX)/size,sz=(maxZ-minZ)/size
  const bytes=new Uint8Array(size*size*4)
  for(let i=3;i<bytes.length;i+=4)bytes[i]=255
  for(const garden of mappedGardens()){
    const ring=garden.paths[0]
    const x0=Math.max(0,Math.floor((Math.min(...ring.map(p=>p[0]))-minX)/sx))
    const x1=Math.min(size-1,Math.floor((Math.max(...ring.map(p=>p[0]))-minX)/sx))
    const z0=Math.max(0,Math.floor((Math.min(...ring.map(p=>p[1]))-minZ)/sz))
    const z1=Math.min(size-1,Math.floor((Math.max(...ring.map(p=>p[1]))-minZ)/sz))
    for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
      const x=minX+(i+.5)*sx,z=minZ+(j+.5)*sz
      if(!inside(x,z,ring)||garden.paths.slice(1).some(h=>inside(x,z,h)))continue
      const k=(j*size+i)*4
      bytes[k]=bytes[k+1]=bytes[k+2]=255
    }
  }
  const t=texture(bytes,size)
  t.generateMipmaps=false;t.minFilter=LinearFilter
  return t
}

export function createMappedVegetation(){
  const group=new Group()
  group.name='V2.04 / vegetação cadastrada'
  const leafGeo=leafGeometry()
  const leafMat=new MeshStandardMaterial({color:'#ffffff',roughness:.92,side:DoubleSide})
  const crownGeo=new IcosahedronGeometry(1,2)
  const crownMat=new MeshStandardMaterial({color:'#ffffff',roughness:1,flatShading:true})
  const barkMat=new MeshStandardMaterial({vertexColors:true,roughness:1,side:DoubleSide})
  const palette=['#294c32','#42653b','#648447','#829a59'].map(v=>new Color(v))
  const temp=new Object3D()
  for(const r of mappedTrees()){
    const [x,z]=r.anchor,h=altitude(x,z)
    if(h===null)throw Error('Mapped tree outside DEM '+r.id)
    const random=rng(Number(r.id.split('/')[1])),tree=new Group()
    tree.name=r.id
    tree.position.set(x,h-dem.originAltitude,z)
    // No species, DAP or height is present for these thirteen points.
    const height=7.2+random()*4.2,spread=2.8+random()*1.8
    tree.userData={entityId:r.id,positionSource:'OSM snapshot',height,dimensionsSource:'artistic estimate; species unknown'}
    const v=(x:number,y:number,z:number)=>new Vector3(x,y,z)
    const trunkTop=v(.15,height*.72,-.13)
    const tubes:Sample[][]=[[{p:v(0,-.06,0),r:.22},{p:v(-.09,height*.25,.09),r:.17},{p:v(.06,height*.49,.03),r:.12},{p:trunkTop,r:.06},{p:v(.22,height*.91,-.18),r:.025}]]
    const clusters:{p:Vector3;r:number}[]=[]
    for(let i=0;i<8;i++){
      const a=i*2.399963+random()*.4,reach=spread*(.54+random()*.30)
      const origin=v(.06,height*(.39+i*.035),.03)
      const end=v(Math.cos(a)*reach,height*(.70+random()*.12),Math.sin(a)*reach)
      const mid=origin.clone().lerp(end,.55);mid.y-=.2
      tubes.push([{p:origin,r:.085},{p:mid,r:.045},{p:end,r:.015}])
      for(let j=0;j<3;j++){
        const angle=a+j*2.399963
        const tip=end.clone().add(v(Math.cos(angle)*.5,.35+random()*.6,Math.sin(angle)*.5))
        tubes.push([{p:end,r:.016},{p:tip,r:.008}])
        clusters.push({p:tip,r:.8+random()*.55})
      }
    }
    clusters.push({p:v(.22,height*.91,-.18),r:.75})
    const wood=new Mesh(woodGeometry(tubes),barkMat)
    wood.castShadow=wood.receiveShadow=true
    tree.add(wood)
    const per=48,leaves=new InstancedMesh(leafGeo,leafMat,clusters.length*per)
    let n=0
    for(const cluster of clusters)for(let i=0;i<per;i++){
      const y=1-2*(i+.5)/per,a=i*2.399963+random()*.4,rr=Math.sqrt(1-y*y)
      const radius=cluster.r*(.45+.55*Math.cbrt(random()))
      temp.position.copy(cluster.p).add(v(Math.cos(a)*rr*radius,y*radius*.75,Math.sin(a)*rr*radius))
      temp.rotation.set(random()*Math.PI,random()*Math.PI*2,random()*Math.PI)
      const size=.25+random()*.25
      temp.scale.setScalar(size)
      temp.updateMatrix()
      leaves.setMatrixAt(n,temp.matrix)
      leaves.setColorAt(n,palette[Math.floor(random()*palette.length)])
      n++
    }
    leaves.instanceMatrix.needsUpdate=true
    if(leaves.instanceColor)leaves.instanceColor.needsUpdate=true
    leaves.computeBoundingSphere()
    leaves.castShadow=leaves.receiveShadow=true
    tree.add(leaves)
    // Low-poly inner crown volume makes the existing branches read as a
    // continuous canopy even at reduced leaf density. No new tree anchors.
    const crown=new InstancedMesh(crownGeo,crownMat,clusters.length)
    for(const [i,cluster] of clusters.entries()){
      temp.position.copy(cluster.p);temp.rotation.set(0,random()*Math.PI*2,0)
      temp.scale.set(cluster.r*.93,cluster.r*.72,cluster.r*.86);temp.updateMatrix()
      crown.setMatrixAt(i,temp.matrix);crown.setColorAt(i,palette[i%palette.length])
    }
    crown.name='Volume interno de copa';crown.userData.keepFullDetail=true
    crown.instanceMatrix.needsUpdate=true;if(crown.instanceColor)crown.instanceColor.needsUpdate=true
    crown.computeBoundingSphere();crown.castShadow=crown.receiveShadow=true;tree.add(crown)
    group.add(tree)
  }
  const geometry=buildTerrain(),pos=geometry.attributes.position
  const uv:number[]=[],colors:number[]=[]
  const [minX,minZ,maxX,maxZ]=dem.bounds
  const low=new Color('#65794b'),high=new Color('#87955f'),color=new Color()
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i)
    pos.setY(i,pos.getY(i)+.025)
    uv.push((x-minX)/(maxX-minX),(z-minZ)/(maxZ-minZ))
    color.copy(low).lerp(high,hash(x,z))
    colors.push(color.r,color.g,color.b)
  }
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3))
  const mask=gardenMask()
  const garden=new Mesh(geometry,new MeshStandardMaterial({vertexColors:true,roughness:1,alphaMap:mask,alphaTest:.5}))
  garden.name='Jardins OSM do entorno'
  garden.userData={entityIds:mappedGardens().map(r=>r.id),appearance:'estimated low vegetation; no internal beds'}
  garden.receiveShadow=true
  group.add(garden)
  return {group,texture:mask}
}

export function createFirstArt(){
  const group=new Group(),paving=createPaving()
  const vegetation=createMappedVegetation(),roads=createRoadSurfaces(),sidewalks=createSidewalks()
  const roadGroup=new Group();roadGroup.name='V2.12 / vias cadastradas';roadGroup.add(...roads.meshes)
  const sidewalkGroup=new Group();sidewalkGroup.name='V2.13 / calçadas estimadas';sidewalkGroup.add(...sidewalks.meshes)
  group.add(paving.mesh,createFigueira(),vegetation.group,roadGroup,sidewalkGroup)
  return {group,vegetation:vegetation.group,roads:roadGroup,sidewalks:sidewalkGroup,setPavingStyle:paving.setStyle,get textures(){return [...paving.textures,vegetation.texture,...roads.textures,...sidewalks.textures] as Texture[]}}
}
