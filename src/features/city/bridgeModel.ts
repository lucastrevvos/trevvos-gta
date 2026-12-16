import {BoxGeometry,Group,InstancedMesh,Matrix4,MeshStandardMaterial,Quaternion,Vector3} from 'three'
import {createCoordinateSystem} from '../graphics-lab/coordinates'
import type {Point} from '../graphics-lab/geography'
import type {MobilityWorld} from '../graphics-lab/bicycle'
import {CAR_CONFIG} from '../praca-v2/carRoad'

// Pinned OSM way/687688904 v15, district-source.json, ODbL.
// Reverse order: island to mainland. The original points are unchanged.
export const bridgeGeo=[[-48.5618313,-27.5930699],[-48.5651979,-27.5937727],[-48.569082,-27.594584],[-48.5692788,-27.5946108],[-48.569426,-27.5946165],[-48.5699129,-27.5945985]] as const
const origin=createCoordinateSystem({longitude:-48.54975,latitude:-27.5975,altitude:13.496})
const axis=bridgeGeo.map(([longitude,latitude])=>origin.toLocal({longitude,latitude,altitude:13.496}))
const lengths=[0]
for(let i=1;i<axis.length;i++)lengths.push(lengths[i-1]+Math.hypot(axis[i].x-axis[i-1].x,axis[i].z-axis[i-1].z))
export const bridgeLength=lengths[lengths.length-1]
export const BRIDGE_WIDTH=12 // artistic usable deck, not measured carriageway
const sea=-13.496
const towerA=bridgeLength*259.080/821.055,towerB=bridgeLength*(259.080+339.471)/821.055
// Isolated illustrative grade. Endpoint heights intentionally not joined
// to an unsurveyed city DEM. Central clearance is referenced, not measured.
export function bridgeHeight(s:number){
  const t=Math.max(0,Math.min(1,s/bridgeLength))
  return sea+18+13*Math.sin(Math.PI*t)
}
export function bridgeAt(s:number){
  const d=Math.max(0,Math.min(bridgeLength,s))
  let i=1;while(i<axis.length-1&&lengths[i]<d)i++
  const a=axis[i-1],b=axis[i],t=(d-lengths[i-1])/(lengths[i]-lengths[i-1]),heading=Math.atan2(b.x-a.x,a.z-b.z)
  return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,y:bridgeHeight(d),heading}
}
export function bridgeProjection(p:Point){
  let best={along:0,distance:Infinity,signed:0,interior:false}
  for(let i=1;i<axis.length;i++){
    const a=axis[i-1],b=axis[i],dx=b.x-a.x,dz=b.z-a.z,len=lengths[i]-lengths[i-1],raw=((p.x-a.x)*dx+(p.z-a.z)*dz)/(len*len),t=Math.max(0,Math.min(1,raw))
    const distance=Math.hypot(p.x-a.x-t*dx,p.z-a.z-t*dz)
    if(distance<best.distance)best={along:lengths[i-1]+len*t,distance,signed:((p.x-a.x)*-dz+(p.z-a.z)*dx)/len,interior:!(i===1&&raw<0||i===axis.length-1&&raw>1)}
  }
  return best
}
export function bridgeSurface(x:number,z:number){
  const p=bridgeProjection({x,z})
  return p.interior&&p.distance<=BRIDGE_WIDTH/2?bridgeHeight(p.along):NaN
}
export function bridgeCanDrive(p:Point){
  const q=bridgeProjection(p),r=CAR_CONFIG.radius
  return q.interior&&q.distance<=BRIDGE_WIDTH/2-r&&q.along>=r&&q.along<=bridgeLength-r
}
export function bridgeWorld():MobilityWorld{
  return {playable:{minX:Math.min(...axis.map(p=>p.x))-20,maxX:Math.max(...axis.map(p=>p.x))+20,minZ:Math.min(...axis.map(p=>p.z))-20,maxZ:Math.max(...axis.map(p=>p.z))+20},surface:bridgeSurface,
    slope:(x,z)=>({x:(bridgeSurface(x+.1,z)-bridgeSurface(x-.1,z))/.2,z:(bridgeSurface(x,z+.1)-bridgeSurface(x,z-.1))/.2}),
    collisionSource:{query:()=>[]}}
}
export function createBridgeVisual(height=bridgeHeight){
  const group=new Group();group.name='Ponte Hercílio Luz / estudo arcade georreferenciado'
  group.userData={source:'OSM way/687688904 v15; illustrative structural dimensions',previewOnly:height===bridgeHeight}
  const beams:{a:Vector3;b:Vector3;w:number;d:number;color:'steel'|'deck'|'concrete'|'mark'}[]=[]
  const beam=(a:Vector3,b:Vector3,w:number,d:number,color:typeof beams[number]['color'])=>beams.push({a,b,w,d,color})
  function p(s:number,offset=0,dy=0){const q=bridgeAt(s);return new Vector3(q.x+Math.cos(q.heading)*offset,height(s)+dy,q.z+Math.sin(q.heading)*offset)}
  const steps=Math.ceil(bridgeLength/4)
  for(let i=0;i<steps;i++){
    const a=bridgeLength*i/steps,b=bridgeLength*(i+1)/steps
    beam(p(a,0,-.35),p(b,0,-.35),BRIDGE_WIDTH,.7,'deck')
    beam(p(a,0,.035),p(b,0,.035),.12,.035,'mark')
    for(const side of [-1,1]){
      const off=side*BRIDGE_WIDTH/2
      beam(p(a,off,1.05),p(b,off,1.05),.16,.16,'steel')
      beam(p(a,off,.42),p(b,off,.42),.12,.12,'steel')
      beam(p(a,off,0),p(a,off,1.15),.14,.14,'steel')
      beam(p(a,off,-2.6),p(b,off,-2.6),.3,.3,'steel')
      beam(p(a,off,-2.6),p(b,off,-.5),.18,.18,'steel')
    }
  }
  for(const s of [towerA,towerB]){
    for(const side of [-1,1]){
      const base=p(s,side*7,-3);base.y=sea
      const top=p(s,side*7);top.y=sea+75
      beam(base,top,1.4,1.4,'steel')
      const foundation=base.clone();foundation.y-=1
      beam(foundation,base.clone().add(new Vector3(0,4,0)),4,4,'concrete')
    }
    for(const dy of [5,17,29,40]){
      beam(p(s,-7,dy),p(s,7,dy),.9,.9,'steel')
      if(dy<40)beam(p(s,-7,dy),p(s,7,dy+11),.36,.36,'steel')
    }
  }
  for(const side of [-1,1]){
    const cable=(s:number)=>{const a=p(s,side*6.7);const t=(s-towerA)/(towerB-towerA)
      a.y=s<towerA?sea+20+55*s/towerA:s>towerB?sea+75-55*(s-towerB)/(bridgeLength-towerB):sea+75-36*4*t*(1-t);return a}
    const n=Math.ceil(bridgeLength/8)
    for(let i=0;i<n;i++){
      const a=bridgeLength*i/n,b=bridgeLength*(i+1)/n
      beam(cable(a),cable(b),.4,.4,'steel')
      if(a>towerA&&a<towerB)beam(p(a,side*6.7),cable(a),.13,.13,'steel')
      else if(i%4===0){const base=p(a,side*4);base.y=sea-2;beam(base,p(a,side*4,-2.8),1.2,1.2,'concrete')}
    }
  }
  const geometry=new BoxGeometry(1,1,1),up=new Vector3(0,1,0),q=new Quaternion(),m=new Matrix4()
  const colors={steel:'#727c7d',deck:'#4e5354',concrete:'#a6a199',mark:'#d7c277'}
  // Unit box Y is longitudinal; choose local X and Z using the beam direction.
  for(const kind of ['steel','deck','concrete','mark'] as const){
    const selected=beams.filter(b=>b.color===kind)
    const mesh=new InstancedMesh(geometry,new MeshStandardMaterial({color:colors[kind],roughness:.78,metalness:kind==='steel'?.55:0}),selected.length)
    selected.forEach((b,i)=>{
      const dir=b.b.clone().sub(b.a),len=dir.length(),center=b.a.clone().add(b.b).multiplyScalar(.5)
      dir.normalize()
      const side=new Vector3(-dir.z,0,dir.x)
      if(side.lengthSq()<1e-8)q.setFromUnitVectors(up,dir)
      else {side.normalize();q.setFromRotationMatrix(new Matrix4().makeBasis(side,dir,side.clone().cross(dir)))}
      m.compose(center,q,new Vector3(b.w,len+.08,b.d));mesh.setMatrixAt(i,m)
    })
    mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.receiveShadow=true;group.add(mesh)
  }
  return group
}
