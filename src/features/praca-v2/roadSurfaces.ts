import { DataTexture, Float32BufferAttribute, Mesh, MeshStandardMaterial, NearestFilter, RGBAFormat, SRGBColorSpace, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter } from 'three'
import { buildArtTerrain } from './cathedralGrade'
import { clipSegment, dem } from './terrainModel'
import survey from './survey.json'

export const ROAD_MASK_SIZE=2048
export const ROAD_OFFSET=.012
const classes=['secondary','tertiary','residential','service','living_street','primary','unclassified','pedestrian']
export const surfaces=['asphalt','sett','paving_stones'] as const
export type RoadSurface=typeof surfaces[number]
type Entry=(typeof survey.records)[number]
export type RoadSegment={id:string;name:string;surface:RoadSurface;a:number[];b:number[];width:number;widthSource:string}
function isSurface(s:string|undefined):s is RoadSurface{return surfaces.some(v=>v===s)}
function widthFor(r:Entry){
  const tagged=Number(r.tags.width),lanes=Number(r.tags.lanes)
  if(Number.isFinite(tagged)&&tagged>0&&tagged<=30)return {width:tagged,widthSource:'OSM width (unverified)'}
  if(Number.isInteger(lanes)&&lanes>=1&&lanes<=6)return {width:lanes*3,widthSource:'estimated 3 m per OSM lane'}
  const fallback:Record<string,number>={secondary:6,tertiary:5.5,residential:5,service:3.5,living_street:4,pedestrian:5,primary:7,unclassified:4.5}
  return {width:fallback[r.tags.highway??'']??4,widthSource:'estimated by highway class'}
}
export function mappedRoadSegments():RoadSegment[]{
  return survey.records.flatMap(r=>{
    const surface=r.tags.surface
    if(r.category!=='path'||r.type!=='LineString'||!classes.includes(r.tags.highway??'')||!isSurface(surface))return []
    return r.paths.flatMap(path=>path.slice(1).flatMap((b,i)=>{
      const pair=clipSegment(path[i],b)
      if(!pair||Math.hypot(pair[1][0]-pair[0][0],pair[1][1]-pair[0][1])<1e-6)return []
      return [{id:r.id,name:r.name,surface,a:pair[0],b:pair[1],...widthFor(r)}]
    }))
  })
}
function inside(x:number,z:number,ring:number[][]){
  let hit=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j]
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit
  }
  return hit
}
function inPolygon(x:number,z:number,rings:number[][][]){return inside(x,z,rings[0])&&!rings.slice(1).some(r=>inside(x,z,r))}
// One exclusive surface per texel. Nearest centreline wins at junctions;
// shared endpoints produce round joins. No bridge/deck height is inferred.
export function roadCoverage(size=ROAD_MASK_SIZE){
  if(!Number.isInteger(size)||size<1||size>4096)throw Error('Invalid road mask size')
  const [minX,minZ,maxX,maxZ]=dem.bounds,sx=(maxX-minX)/size,sz=(maxZ-minZ)/size
  const labels=new Uint8Array(size*size),scores=new Float32Array(labels.length)
  scores.fill(Infinity)
  for(const r of mappedRoadSegments()){
    const {a,b,width}=r,dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz,half=width/2
    const x0=Math.max(0,Math.floor((Math.min(a[0],b[0])-half-minX)/sx)),x1=Math.min(size-1,Math.ceil((Math.max(a[0],b[0])+half-minX)/sx))
    const z0=Math.max(0,Math.floor((Math.min(a[1],b[1])-half-minZ)/sz)),z1=Math.min(size-1,Math.ceil((Math.max(a[1],b[1])+half-minZ)/sz))
    const label=surfaces.indexOf(r.surface)+1
    for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
      const x=minX+(i+.5)*sx,z=minZ+(j+.5)*sz
      const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l))
      const d=(x-a[0]-t*dx)**2+(z-a[1]-t*dz)**2,k=j*size+i
      if(d<=half*half&&(d<scores[k]||(d===scores[k]&&label<labels[k]))){scores[k]=d;labels[k]=label}
    }
  }
  // Protect the mapped park and solid buildings/equipment. Rasterize only
  // their bounding rectangles, rather than testing every road against every ring.
  for(const r of survey.records){
    if(r.type!=='Polygon'||!['plaza','building','equipment','monument'].includes(r.category))continue
    const ring=r.paths[0],xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1])
    const x0=Math.max(0,Math.floor((Math.min(...xs)-minX)/sx)),x1=Math.min(size-1,Math.ceil((Math.max(...xs)-minX)/sx))
    const z0=Math.max(0,Math.floor((Math.min(...zs)-minZ)/sz)),z1=Math.min(size-1,Math.ceil((Math.max(...zs)-minZ)/sz))
    for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
      const k=j*size+i
      if(labels[k]&&inPolygon(minX+(i+.5)*sx,minZ+(j+.5)*sz,r.paths))labels[k]=0
    }
  }
  return labels
}
function hash(x:number,y:number){let n=Math.imul(x+31,374761393)+Math.imul(y+17,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296}
export function roadTile(surface:RoadSurface,size=256){
  const bytes=new Uint8Array(size*size*4),bump=new Uint8Array(bytes.length)
  const blocks=surface==='sett'?12:8
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size*blocks,v=y/size*blocks,row=Math.floor(v),col=Math.floor(u+(row%2)*.5)
    const fx=(u+(row%2)*.5)%1,fy=v%1,edge=Math.min(fx,1-fx,fy,1-fy)
    const grain=hash(x,y),tone=hash(col%blocks,row%blocks)
    const stone=surface!=='asphalt',joint=stone&&edge<.055
    const shade=stone?(joint?75:123+tone*40+(grain-.5)*20):70+(grain-.5)*24+(grain>.965?24:0)
    const h=stone?(joint?45:155+grain*30):100+grain*55
    const k=(y*size+x)*4
    bytes[k]=Math.round(shade+(stone?6:0));bytes[k+1]=Math.round(shade+(stone?3:0));bytes[k+2]=Math.round(shade)
    bytes[k+3]=255;bump[k]=bump[k+1]=bump[k+2]=Math.round(h);bump[k+3]=255
  }
  const map=new DataTexture(bytes,size,size,RGBAFormat),relief=new DataTexture(bump,size,size,RGBAFormat)
  map.colorSpace=SRGBColorSpace
  for(const t of [map,relief]){t.wrapS=t.wrapT=RepeatWrapping;t.channel=1;t.magFilter=LinearFilter;t.minFilter=LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true}
  return {map,relief}
}
export function createRoadSurfaces(size=ROAD_MASK_SIZE){
  const labels=roadCoverage(size),geometry=buildArtTerrain(),p=geometry.attributes.position
  const uv:number[]=[],uv1:number[]=[]
  const [minX,minZ,maxX,maxZ]=dem.bounds
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)
    p.setY(i,p.getY(i)+ROAD_OFFSET)
    uv.push((x-minX)/(maxX-minX),(z-minZ)/(maxZ-minZ))
    uv1.push(x/2,z/2)
  }
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geometry.setAttribute('uv1',new Float32BufferAttribute(uv1,2))
  const meshes:Mesh[]=[],textures:DataTexture[]=[]
  for(const [i,surface] of surfaces.entries()){
    const rgba=new Uint8Array(labels.length*4)
    for(let j=0;j<labels.length;j++){
      const k=j*4,value=labels[j]===i+1?255:0
      rgba[k]=rgba[k+1]=rgba[k+2]=value;rgba[k+3]=255
    }
    const mask=new DataTexture(rgba,size,size,RGBAFormat)
    // Nearest masks share an exclusive class map, avoiding overlapping coplanar fragments.
    mask.magFilter=mask.minFilter=NearestFilter;mask.generateMipmaps=false;mask.needsUpdate=true
    const {map,relief}=roadTile(surface)
    const material=new MeshStandardMaterial({map,bumpMap:relief,bumpScale:surface==='asphalt'?.008:.025,roughness:.96,alphaMap:mask,alphaTest:.5})
    const mesh=new Mesh(geometry,material)
    mesh.name='V2.12 / '+surface;mesh.receiveShadow=true
    mesh.userData={surface,entityIds:[...new Set(mappedRoadSegments().filter(r=>r.surface===surface).map(r=>r.id))],widthSource:'OSM width or explicitly estimated by lane/class'}
    meshes.push(mesh);textures.push(mask,map,relief)
  }
  return {meshes,textures}
}
