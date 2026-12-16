import { BufferGeometry, DataTexture, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial, NearestFilter, RGBAFormat } from 'three'
import { artAltitude, buildArtTerrain, centralStair, palaceEntrance, walkAltitude } from './cathedralGrade'
import { mappedRoadSegments, roadCoverage, ROAD_MASK_SIZE } from './roadSurfaces'
import { dem } from './terrainModel'
import survey from './survey.json'

export const SIDEWALK_WIDTH=1.5
export const CURB_HEIGHT=.12
export const CROSSING_HEIGHT=.02
const [minX,minZ,maxX,maxZ]=dem.bounds
const heights=[0,CURB_HEIGHT,CROSSING_HEIGHT]
const pedestrianIds=new Set(survey.records.filter(r=>r.tags.highway==='pedestrian').map(r=>r.id))
const vehicleRoads=mappedRoadSegments().filter(r=>!pedestrianIds.has(r.id))
function distance(x:number,z:number,a:number[],b:number[]){
  const dx=b[0]-a[0],dz=b[1]-a[1]
  const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)))
  return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)
}
function inside(x:number,z:number,ring:number[][]){
  let hit=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j]
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit
  }
  return hit
}
export function mappedCrossings(){
  return survey.records.filter(r=>r.type==='Point'&&r.tags.highway==='crossing')
    .flatMap(r=>{
      const [x,z]=r.anchor
      if(x<minX||x>maxX||z<minZ||z>maxZ)return []
      const roads=vehicleRoads.filter(s=>distance(x,z,s.a,s.b)<.5)
      if(!roads.length)return []
      return [{id:r.id,x,z,radius:Math.max(...roads.map(s=>s.width/2))+SIDEWALK_WIDTH+.3}]
    })
}
export function sidewalkCoverage(size=ROAD_MASK_SIZE){
  const roads=roadCoverage(size),labels=new Uint8Array(roads.length)
  const sx=(maxX-minX)/size,sz=(maxZ-minZ)/size
  const raster=(x0:number,z0:number,x1:number,z1:number,fn:(x:number,z:number,k:number)=>void)=>{
    const a=Math.max(0,Math.floor((x0-minX)/sx)),b=Math.min(size-1,Math.ceil((x1-minX)/sx))
    const c=Math.max(0,Math.floor((z0-minZ)/sz)),d=Math.min(size-1,Math.ceil((z1-minZ)/sz))
    for(let j=c;j<=d;j++)for(let i=a;i<=b;i++)fn(minX+(i+.5)*sx,minZ+(j+.5)*sz,j*size+i)
  }
  // Estimated strips around mapped vehicle roads, not cadastral sidewalks.
  for(const r of vehicleRoads){
    const {a,b}=r,half=r.width/2,outer=half+SIDEWALK_WIDTH
    raster(Math.min(a[0],b[0])-outer,Math.min(a[1],b[1])-outer,Math.max(a[0],b[0])+outer,Math.max(a[1],b[1])+outer,(x,z,k)=>{
      if(roads[k])return
      const d=distance(x,z,a,b)
      if(d>=half&&d<=outer)labels[k]=1
    })
  }
  for(const r of survey.records){
    if(r.type!=='Polygon'||!['plaza','building','equipment','monument','garden'].includes(r.category))continue
    const ring=r.paths[0],xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1])
    raster(Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs),(x,z,k)=>{
      if(labels[k]&&inside(x,z,ring)&&!r.paths.slice(1).some(h=>inside(x,z,h)))labels[k]=0
    })
  }
  // Keep the homologated landmark access corridors unchanged.
  const {upper,lower,width}=centralStair,margin=width/2+2
  raster(Math.min(upper[0],lower[0])-margin,Math.min(upper[1],lower[1])-margin,Math.max(upper[0],lower[0])+margin,Math.max(upper[1],lower[1])+margin,(x,z,k)=>{
    if(distance(x,z,upper,lower)<margin)labels[k]=0
  })
  const p=palaceEntrance
  raster(p.x-7,p.z-7,p.x+7,p.z+7,(x,z,k)=>{if(Math.hypot(x-p.x,z-p.z)<7)labels[k]=0})
  // Lower existing estimated sidewalks at mapped crossing points. No zebra
  // markings are asserted because the snapshot does not specify their type.
  for(const p of mappedCrossings()){
    raster(p.x-p.radius,p.z-p.radius,p.x+p.radius,p.z+p.radius,(x,z,k)=>{
      if(labels[k]&&Math.hypot(x-p.x,z-p.z)<=p.radius)labels[k]=2
    })
  }
  return labels
}
let cached:Uint8Array|undefined
function coverage(){return cached??(cached=sidewalkCoverage())}
export function sidewalkRise(x:number,z:number){
  if(!Number.isFinite(x)||!Number.isFinite(z)||x<minX||z<minZ||x>maxX||z>maxZ)return 0
  const i=Math.min(ROAD_MASK_SIZE-1,Math.floor((x-minX)/(maxX-minX)*ROAD_MASK_SIZE))
  const j=Math.min(ROAD_MASK_SIZE-1,Math.floor((z-minZ)/(maxZ-minZ)*ROAD_MASK_SIZE))
  return heights[coverage()[j*ROAD_MASK_SIZE+i]]
}
export function urbanWalkAltitude(x:number,z:number){
  const base=walkAltitude(x,z)
  return base===null?null:base+sidewalkRise(x,z)
}
export function createSidewalks(size=ROAD_MASK_SIZE){
  const labels=size===ROAD_MASK_SIZE?coverage():sidewalkCoverage(size)
  const meshes:Mesh[]=[],textures:DataTexture[]=[]
  const sx=(maxX-minX)/size,sz=(maxZ-minZ)/size
  for(const label of [1,2]){
    const rgba=new Uint8Array(labels.length*4)
    for(let k=0;k<labels.length;k++){
      const v=labels[k]===label?255:0
      rgba[k*4]=rgba[k*4+1]=rgba[k*4+2]=v;rgba[k*4+3]=255
    }
    const mask=new DataTexture(rgba,size,size,RGBAFormat)
    mask.magFilter=mask.minFilter=NearestFilter;mask.needsUpdate=true
    const g=buildArtTerrain(),p=g.attributes.position,uv:number[]=[]
    for(let i=0;i<p.count;i++){
      p.setY(i,p.getY(i)+heights[label])
      uv.push((p.getX(i)-minX)/(maxX-minX),(p.getZ(i)-minZ)/(maxZ-minZ))
    }
    g.setAttribute('uv',new Float32BufferAttribute(uv,2))
    const m=new Mesh(g,new MeshStandardMaterial({color:label===1?'#b2ad9e':'#c4bcaa',roughness:.97,alphaMap:mask,alphaTest:.5}))
    m.name=label===1?'V2.13 / calçada estimada':'V2.13 / rebaixamento estimado'
    m.receiveShadow=true;meshes.push(m);textures.push(mask)
  }
  const vertices:number[]=[]
  const at=(i:number,j:number)=>i<0||j<0||i>=size||j>=size?0:labels[j*size+i]
  const edge=(x:number,z:number,X:number,Z:number,low:number,high:number)=>{
    const y=artAltitude(x,z)!-dem.originAltitude,Y=artAltitude(X,Z)!-dem.originAltitude
    vertices.push(x,y+low,z,X,Y+low,Z,X,Y+high,Z,x,y+low,z,X,Y+high,Z,x,y+high,z)
  }
  // Vertical sides only on height discontinuities, emitted once from the
  // higher cell. Geometry matches the nearest-filtered physical mask.
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const h=heights[at(i,j)]
    if(!h)continue
    const x=minX+i*sx,z=minZ+j*sz,X=Math.min(maxX,x+sx),Z=Math.min(maxZ,z+sz)
    for(const [di,dj,a,b,c,d] of [[-1,0,x,z,x,Z],[1,0,X,z,X,Z],[0,-1,x,z,X,z],[0,1,x,Z,X,Z]]){
      const low=heights[at(i+di,j+dj)]
      if(h>low)edge(a,b,c,d,low,h)
    }
  }
  const curb=new BufferGeometry()
  curb.setAttribute('position',new Float32BufferAttribute(vertices,3));curb.computeVertexNormals()
  const m=new Mesh(curb,new MeshStandardMaterial({color:'#8f8b80',roughness:1,side:DoubleSide}))
  m.name='V2.13 / meios-fios estimados';m.receiveShadow=true;meshes.push(m)
  return {meshes,textures}
}
