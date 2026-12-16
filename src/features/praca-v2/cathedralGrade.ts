import { BoxGeometry, BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial } from 'three'
import { altitude, dem } from './terrainModel'
import survey from './survey.json'

const church=survey.records.find(r=>r.id==='way/131337293')!
const ring=church.paths[0].slice(0,-1)
const [a,b]=ring
// Provisional floor tied to the mapped front, not the highest rear DEM sample.
export const cathedralFloor=altitude((a[0]+b[0])/2,(a[1]+b[1])/2)!+.08
const target=cathedralFloor-.08
const palace=survey.records.find(r=>r.id==='way/150819853')!
const palaceRing=palace.paths[0].slice(0,-1)
// Plaza-facing facade segment and a central bay in the existing stylized model.
// Door location and floor are artistic estimates, not a surveyed entrance.
export const palaceFrontEdge=3
const pa=palaceRing[palaceFrontEdge],pb=palaceRing[palaceFrontEdge+1]
const pdx=pb[0]-pa[0],pdz=pb[1]-pa[1],plen=Math.hypot(pdx,pdz)
const bays=Math.max(1,Math.floor(plen/3.05))
export const palaceDoorBay=Math.floor(bays/2)
const fraction=(palaceDoorBay+.5)/bays
const winding=Math.sign(palaceRing.reduce((sum,p,i)=>{
  const q=palaceRing[(i+1)%palaceRing.length]
  return sum+p[0]*q[1]-p[1]*q[0]
},0))
export const palaceEntrance={x:pa[0]+pdx*fraction,z:pa[1]+pdz*fraction,nx:pdz/plen*winding,nz:-pdx/plen*winding}
const palaceTarget=altitude(palaceEntrance.x,palaceEntrance.z)!
export const palaceFloor=palaceTarget+.08
const step=dem.step/2
const [minX,minZ,maxX,maxZ]=dem.bounds
const columns=(maxX-minX)/step+1,rows=(maxZ-minZ)/step+1
function footprintDistance(x:number,z:number,ring:number[][]){
  let inside=false,nearest=Infinity
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[j],b=ring[i],dx=b[0]-a[0],dz=b[1]-a[1]
    const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)))
    nearest=Math.min(nearest,Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz))
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside
  }
  return inside?0:nearest
}
// Derived artistic grade only. Cut high samples at the cathedral; locally
// blend both low and high samples at the palace to its provisional platform. The pinned DEM and technical route are unchanged.
// A 2 m interpolated mesh is NOT a new measurement or increased source accuracy.
const heights=Array.from({length:columns*rows},(_,i)=>{
  const x=minX+(i%columns)*step,z=minZ+Math.floor(i/columns)*step
  const raw=altitude(x,z)!
  const t=Math.max(0,Math.min(1,(footprintDistance(x,z,ring)-3)/4))
  const cathedral=raw-Math.max(0,raw-target)*(1-t*t*(3-2*t))
  const p=Math.max(0,Math.min(1,(footprintDistance(x,z,palaceRing)-3)/5))
  if(p===1)return cathedral
  return palaceTarget+(cathedral-palaceTarget)*p*p*(3-2*p)
})
export function artAltitude(x:number,z:number):number|null{
  if(!Number.isFinite(x)||!Number.isFinite(z)||x<minX||x>maxX||z<minZ||z>maxZ)return null
  const gx=(x-minX)/step,gz=(z-minZ)/step
  const col=Math.min(columns-2,Math.floor(gx)),row=Math.min(rows-2,Math.floor(gz))
  const u=gx-col,v=gz-row,i=row*columns+col
  const a=heights[i],b=heights[i+1],c=heights[i+columns],d=heights[i+columns+1]
  return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v)
}
export function buildArtTerrain(){
  const positions:number[]=[],indices:number[]=[]
  for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){
    const i=r*columns+c
    positions.push(minX+c*step,heights[i]-dem.originAltitude,minZ+r*step)
    if(r<rows-1&&c<columns-1){const j=i+columns;indices.push(i,j,i+1,i+1,j,j+1)}
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(positions,3))
  g.setIndex(indices);g.computeVertexNormals()
  return g
}

// Central stair centreline and width from the existing OSM snapshot.
// Number/rise of treads are a provisional artistic interpretation.
const stairs=survey.records.find(r=>r.id==='way/670006862')!
const [upper,lower]=stairs.paths[0]
const dx=upper[0]-lower[0],dz=upper[1]-lower[1],length=Math.hypot(dx,dz)
const ux=dx/length,uz=dz/length,width=Number(stairs.tags.width),count=9
export const centralStair={id:stairs.id,upper,lower,width,length,count}
const at=(t:number,offset:number)=>({x:lower[0]+ux*t-uz*offset,z:lower[1]+uz*t+ux*offset})
export const treads=Array.from({length:count},(_,i)=>{
  const start=i*length/count,end=(i+1)*length/count
  const samples:number[]=[]
  for(let j=0;j<=8;j++)for(let k=0;k<=8;k++){
    const p=at(start+(end-start)*j/8,width*(k/8-.5))
    samples.push(artAltitude(p.x,p.z)!)
  }
  return {start,end,top:Math.max(...samples)+.015,bottom:Math.min(...samples)-.06}
})
export function walkAltitude(x:number,z:number){
  const base=artAltitude(x,z)
  if(base===null)return null
  const rx=x-lower[0],rz=z-lower[1],along=rx*ux+rz*uz,across=-rx*uz+rz*ux
  if(along<0||along>length||Math.abs(across)>width/2)return base
  const tread=treads[Math.min(count-1,Math.floor(along/length*count))]
  return Math.max(base,tread.top)
}
export function createCathedralSteps(){
  const group=new Group()
  group.name=stairs.id
  group.userData={source:'OSM central stair centreline and width; tread count and heights estimated'}
  const material=new MeshStandardMaterial({color:'#b7ae99',roughness:.96})
  for(const tread of treads){
    const p=at((tread.start+tread.end)/2,0)
    const mesh=new Mesh(new BoxGeometry(width,tread.top-tread.bottom,tread.end-tread.start),material)
    mesh.position.set(p.x,(tread.top+tread.bottom)/2-dem.originAltitude,p.z)
    mesh.rotation.y=Math.atan2(ux,uz)
    mesh.receiveShadow=true;mesh.castShadow=true;group.add(mesh)
  }
  return group
}
