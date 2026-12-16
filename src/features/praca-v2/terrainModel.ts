import { BufferGeometry, Color, Float32BufferAttribute } from 'three'
import terrain from './terrain.json'

export const dem = terrain
export function altitude(x: number, z: number): number | null {
  const [minX,minZ,maxX,maxZ]=dem.bounds
  if(!Number.isFinite(x)||!Number.isFinite(z)||x<minX||x>maxX||z<minZ||z>maxZ)return null
  const gx=(x-minX)/dem.step,gz=(z-minZ)/dem.step
  const col=Math.min(dem.columns-2,Math.floor(gx)),row=Math.min(dem.rows-2,Math.floor(gz))
  const u=gx-col,v=gz-row,i=row*dem.columns+col
  const a=dem.heights[i],b=dem.heights[i+1],c=dem.heights[i+dem.columns],d=dem.heights[i+dem.columns+1]
  // Same diagonal and planar interpolation as the rendered mesh.
  return u+v<=1 ? a+(b-a)*u+(c-a)*v : d+(c-d)*(1-u)+(b-d)*(1-v)
}
export function buildTerrain(){
  const [minX,minZ]=dem.bounds
  const low=Math.min(...dem.heights),high=Math.max(...dem.heights)
  const positions:number[]=[],colors:number[]=[],indices:number[]=[]
  const lo=new Color('#7f9b82'),mid=new Color('#c2c8a7'),hi=new Color('#d7c09a')
  const color=new Color()
  for(let r=0;r<dem.rows;r++)for(let c=0;c<dem.columns;c++){
    const h=dem.heights[r*dem.columns+c]
    positions.push(minX+c*dem.step,h-dem.originAltitude,minZ+r*dem.step)
    const t=(h-low)/(high-low)
    if(t<0.5)color.copy(lo).lerp(mid,t*2)
    else color.copy(mid).lerp(hi,(t-0.5)*2)
    colors.push(color.r,color.g,color.b)
    if(r<dem.rows-1&&c<dem.columns-1){
      const i=r*dem.columns+c,j=i+dem.columns
      indices.push(i,j,i+1,i+1,j,j+1)
    }
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
// Clip before draping; no clamping or invented continuation outside the grid.
export function clipSegment(a:number[],b:number[]):[number[],number[]]|null{
  const [minX,minZ,maxX,maxZ]=dem.bounds
  let t0=0,t1=1
  const dx=b[0]-a[0],dz=b[1]-a[1]
  for(const [p,q] of [[-dx,a[0]-minX],[dx,maxX-a[0]],[-dz,a[1]-minZ],[dz,maxZ-a[1]]]){
    if(p===0){if(q<0)return null;continue}
    const t=q/p
    if(p<0)t0=Math.max(t0,t);else t1=Math.min(t1,t)
    if(t0>t1)return null
  }
  const at=(t:number)=>[Math.max(minX,Math.min(maxX,a[0]+dx*t)),Math.max(minZ,Math.min(maxZ,a[1]+dz*t))]
  return [at(t0),at(t1)]
}
export function drapedSegments(paths:number[][][],offset=0.18){
  const vertices:number[]=[]
  for(const ring of paths)for(let i=1;i<ring.length;i++){
    const clipped=clipSegment(ring[i-1],ring[i])
    if(!clipped)continue
    const [a,b]=clipped
    const count=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])))
    const sample=(t:number)=>{
      const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t,h=altitude(x,z)
      return h===null?null:[x,h-dem.originAltitude+offset,z]
    }
    for(let j=0;j<count;j++){
      const p=sample(j/count),q=sample((j+1)/count)
      if(p&&q)vertices.push(...p,...q)
    }
  }
  return vertices
}
